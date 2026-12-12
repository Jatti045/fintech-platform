package com.fintechapp.fintech_api.ledger.adapters.query;

import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.dto.transaction.TransactionQueryParams;
import com.fintechapp.fintech_api.dto.transaction.TransactionsResponse;
import com.fintechapp.fintech_api.model.Transaction;
import com.fintechapp.fintech_api.model.TransactionType;
import com.fintechapp.fintech_api.repository.TransactionRepository;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.function.Function;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

public class TransactionLedgerReader {
  private static final int DEFAULT_PAGE = 1;
  private static final int DEFAULT_LIMIT = 20;
  private static final int MAX_LIMIT = 20;

  private final TransactionRepository transactionRepository;
  private final Function<Transaction, TransactionsResponse.TransactionItem> project;

  public TransactionLedgerReader(
      TransactionRepository transactionRepository,
      Function<Transaction, TransactionsResponse.TransactionItem> project) {
    this.project = project;
    this.transactionRepository = transactionRepository;
  }

  /** Returns the authenticated owner’s filtered and paginated ledger. */
  @Transactional(readOnly = true)
  public TransactionsResponse getTransactions(
      AuthenticatedUser authenticatedUser, TransactionQueryParams params) {
    String userId = requireUserId(authenticatedUser);

    int pageNum = normalizePage(params.page());
    int limitNum = normalizeLimit(params.limit());

    Specification<Transaction> spec = Specification.where(userIdEquals(userId));

    String normalizedType = normalizeOptional(params.type());
    if (StringUtils.hasText(normalizedType)) {
      TransactionType transactionType = parseType(normalizedType);
      spec = spec.and(typeEquals(transactionType));
    }

    String ledgerKind = normalizeOptional(params.ledgerKind());
    if (StringUtils.hasText(ledgerKind)) {
      spec = spec.and(ledgerKindMatches(ledgerKind));
    }

    String category = normalizeOptional(params.category());
    if (StringUtils.hasText(category)) {
      spec =
          spec.and((root, query, cb) ->
              cb.equal(cb.lower(cb.trim(root.<String>get("category"))), category.toLowerCase(Locale.ROOT)));
    }

    String budgetId = normalizeOptional(params.budgetId());
    if (StringUtils.hasText(budgetId)) {
      spec = spec.and((root, query, cb) -> cb.equal(root.get("budget").get("id"), budgetId));
    }

    spec = applyCurrentMonthYearFilter(spec, params.currentMonth(), params.currentYear());

    Instant startDateInstant = parseStartDate(params.startDate());
    if (startDateInstant != null) {
      spec =
          spec.and(
              (root, query, cb) -> cb.greaterThanOrEqualTo(root.get("date"), startDateInstant));
    }

    DateBoundary endBoundary = parseEndDate(params.endDate());
    if (endBoundary != null) {
      if (endBoundary.isDateOnly()) {
        spec = spec.and((root, query, cb) -> cb.lessThan(root.get("date"), endBoundary.instant()));
      } else {
        spec =
            spec.and(
                (root, query, cb) -> cb.lessThanOrEqualTo(root.get("date"), endBoundary.instant()));
      }
    }

    Double minAmount = parseDouble(params.minAmount(), "minAmount");
    if (minAmount != null) {
      spec = spec.and((root, query, cb) -> cb.greaterThanOrEqualTo(root.get("amount"), minAmount));
    }

    Double maxAmount = parseDouble(params.maxAmount(), "maxAmount");
    if (maxAmount != null) {
      spec = spec.and((root, query, cb) -> cb.lessThanOrEqualTo(root.get("amount"), maxAmount));
    }

    String searchQuery = normalizeOptional(params.searchQuery());
    if (StringUtils.hasText(searchQuery)) {
      spec = spec.and(searchMatches(searchQuery));
    }

    PageRequest pageRequest =
        PageRequest.of(pageNum - 1, limitNum, Sort.by(Sort.Direction.DESC, "date", "id"));
    Page<Transaction> page = transactionRepository.findAll(spec, pageRequest);
    List<Transaction> transactions = page.getContent();
    long totalCount = page.getTotalElements();

    int totalPages = (int) Math.ceil(totalCount / (double) limitNum);

    TransactionsResponse.Data data =
        new TransactionsResponse.Data(
            transactions.stream().map(project).toList(),
            new TransactionsResponse.Pagination(
                pageNum, totalPages, totalCount, pageNum < totalPages, pageNum > 1, limitNum),
            new TransactionsResponse.Filters(
                normalizedType,
                category,
                normalizeOptional(params.startDate()),
                normalizeOptional(params.endDate()),
                budgetId,
                minAmount,
                maxAmount));

    return new TransactionsResponse(true, "Transactions retrieved successfully", data);
  }

  private Specification<Transaction> ledgerKindMatches(String ledgerKind) {
    return switch (ledgerKind) {
      case "spending" ->
          (root, query, cb) -> cb.and(cb.isFalse(root.get("transfer")),
              cb.equal(root.get("type"), TransactionType.EXPENSE));
      case "income" ->
          (root, query, cb) ->
              cb.and(
                  cb.isFalse(root.get("transfer")),
                  cb.equal(root.get("type"), TransactionType.INCOME));
      case "transfer_in" -> directionalTransferMatches(TransactionType.INCOME, "%transfer in%");
      case "transfer_out" -> directionalTransferMatches(TransactionType.EXPENSE, "%transfer out%");
      default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid ledgerKind");
    };
  }

  private Specification<Transaction> directionalTransferMatches(
      TransactionType direction, String legacyDescription) {
    return (root, query, cb) ->
        cb.or(
            cb.and(cb.isTrue(root.get("transfer")), cb.equal(root.get("type"), direction)),
            cb.and(
                cb.isFalse(root.get("transfer")),
                cb.or(
                    cb.like(cb.lower(cb.trim(root.<String>get("category"))), legacyDescription),
                    cb.like(cb.lower(root.get("name")), legacyDescription))));
  }

  private Specification<Transaction> userIdEquals(String userId) {
    return (root, query, cb) -> cb.equal(root.get("user").get("id"), userId);
  }

  private Specification<Transaction> typeEquals(TransactionType type) {
    return (root, query, cb) -> cb.equal(root.get("type"), type);
  }

  private Specification<Transaction> searchMatches(String rawSearchQuery) {
    String search = "%" + rawSearchQuery.toLowerCase(Locale.ROOT) + "%";
    return (root, query, cb) -> {
      Predicate nameMatch = cb.like(cb.lower(root.get("name")), search);
      Predicate descriptionMatch =
          cb.like(cb.lower(cb.coalesce(root.get("description"), "")), search);
      return cb.or(nameMatch, descriptionMatch);
    };
  }

  private Specification<Transaction> applyCurrentMonthYearFilter(
      Specification<Transaction> base, String currentMonthRaw, String currentYearRaw) {
    if (currentMonthRaw == null || currentYearRaw == null) {
      return base;
    }

    Integer month = parseInteger(currentMonthRaw);
    Integer year = parseInteger(currentYearRaw);
    if (month == null || year == null || month < 0 || month > 11 || year <= 0) {
      return base;
    }

    Instant from = LocalDate.of(year, month + 1, 1).atStartOfDay().toInstant(ZoneOffset.UTC);
    Instant to =
        LocalDate.of(year, month + 1, 1).plusMonths(1).atStartOfDay().toInstant(ZoneOffset.UTC);

    return base.and((root, query, cb) ->
        cb.and(cb.greaterThanOrEqualTo(root.get("date"), from), cb.lessThan(root.get("date"), to)));
  }

  private String requireUserId(AuthenticatedUser authenticatedUser) {
    if (authenticatedUser == null || !StringUtils.hasText(authenticatedUser.userId())) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not authenticated");
    }
    return authenticatedUser.userId();
  }

  private int normalizePage(String rawPage) {
    Integer parsed = parseInteger(rawPage);
    return Math.max(DEFAULT_PAGE, parsed == null ? DEFAULT_PAGE : parsed);
  }

  private int normalizeLimit(String rawLimit) {
    Integer parsed = parseInteger(rawLimit);
    int candidate = parsed == null ? DEFAULT_LIMIT : parsed;
    return Math.min(MAX_LIMIT, Math.max(1, candidate));
  }

  private Integer parseInteger(String raw) {
    if (!StringUtils.hasText(raw)) {
      return null;
    }

    try {
      return Integer.parseInt(raw.trim());
    } catch (NumberFormatException ignored) {
      return null;
    }
  }

  private TransactionType parseType(String rawType) {
    try {
      return TransactionType.valueOf(rawType.toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException ex) {
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Invalid transaction type. Must be either INCOME or EXPENSE");
    }
  }

  private record DateBoundary(Instant instant, boolean isDateOnly) {}

  private Instant parseStartDate(String rawDate) {
    if (!StringUtils.hasText(rawDate)) {
      return null;
    }

    String normalized = rawDate.trim();
    try {
      return Instant.parse(normalized);
    } catch (Exception ignored) {
    }

    try {
      return LocalDate.parse(normalized).atStartOfDay().toInstant(ZoneOffset.UTC);
    } catch (Exception ignored) {
    }

    try {
      return LocalDateTime.parse(normalized).toInstant(ZoneOffset.UTC);
    } catch (Exception ignored) {
    }

    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid startDate format");
  }

  private DateBoundary parseEndDate(String rawDate) {
    if (!StringUtils.hasText(rawDate)) {
      return null;
    }

    String normalized = rawDate.trim();
    if (normalized.contains("T")) {
      try {
        return new DateBoundary(Instant.parse(normalized), false);
      } catch (Exception ignored) {
      }

      try {
        return new DateBoundary(LocalDateTime.parse(normalized).toInstant(ZoneOffset.UTC), false);
      } catch (Exception ignored) {
      }
    } else {
      try {
        LocalDate date = LocalDate.parse(normalized);
        return new DateBoundary(date.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC), true);
      } catch (Exception ignored) {
      }
    }

    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid endDate format");
  }

  private Double parseDouble(String raw, String paramName) {
    if (!StringUtils.hasText(raw)) {
      return null;
    }

    try {
      return Double.parseDouble(raw.trim());
    } catch (NumberFormatException ex) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid " + paramName + " format");
    }
  }

  private String normalizeOptional(String value) {
    return StringUtils.hasText(value) ? value.trim() : null;
  }
}
