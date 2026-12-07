package com.fintechapp.fintech_api.banking.adapters.plaid;

import com.fintechapp.fintech_api.banking.application.ports.BankLinkGateway;
import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed;
import com.fintechapp.fintech_api.banking.application.ports.ProviderFailure;
import com.fintechapp.fintech_api.banking.application.ports.ProviderFailure.Kind;
import com.fintechapp.fintech_api.banking.domain.BankCredential;
import com.fintechapp.fintech_api.banking.domain.BankLinkSession;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.domain.SyncCheckpoint;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

public final class PlaidBankGateway implements BankLinkGateway, BankTransactionFeed {
  public static final String PROVIDER = "plaid";
  private static final String PRODUCT_TRANSACTIONS = "transactions";
  private static final int SYNC_COUNT = 500;
  private static final DateTimeFormatter ISO_OFFSET = DateTimeFormatter.ISO_OFFSET_DATE_TIME;
  private static final DateTimeFormatter PLAID_DATE = DateTimeFormatter.ISO_LOCAL_DATE;
  private static final ObjectMapper ERROR_BODY_MAPPER = new ObjectMapper();
  private static final Logger logger = LoggerFactory.getLogger(PlaidBankGateway.class);
  private static final Set<String> TRANSIENT_CODES =
      Set.of(
          "INTERNAL_SERVER_ERROR",
          "RATE_LIMIT_EXCEEDED",
          "INSTITUTION_DOWN",
          "INSTITUTION_NOT_RESPONDING",
          "PLANNED_MAINTENANCE",
          "PRODUCT_NOT_READY",
          "ITEM_RATE_LIMIT_EXCEEDED");

  public record Settings(
      String clientId,
      String secret,
      List<String> countryCodes,
      String language,
      String webhookUrl) {
    @Override
    public String toString() {
      return "Plaid transport settings";
    }
  }

  public record Metadata(
      String rawCategory,
      String detailed,
      String institutionCode,
      String primary,
      String confidence)
      implements ImportedTransaction.Provenance {}

  private final RestClient plaidRestClient;
  private final Settings settings;
  private final PlaidCategoryFormatter categories;

  public PlaidBankGateway(
      RestClient plaidRestClient, Settings settings, PlaidCategoryFormatter categories) {
    this.plaidRestClient = plaidRestClient;
    this.settings = settings;
    this.categories = categories;
  }

  @Override
  public BankLinkSession startLink(String userId) {
    Map<String, Object> body = baseBody();
    body.put("client_name", "Fundleaf");
    body.put("country_codes", settings.countryCodes());
    body.put("language", settings.language());
    body.put("user", Map.of("client_user_id", userId));
    body.put("products", List.of(PRODUCT_TRANSACTIONS));
    body.put("transactions", Map.of("days_requested", 365));
    if (StringUtils.hasText(settings.webhookUrl())) {
      body.put("webhook", settings.webhookUrl());
    } else {
      logger.warn(
          "PLAID_WEBHOOK_URL is not configured; link tokens are created WITHOUT a webhook URL "
              + "and Plaid will not send webhooks for new items.");
    }

    JsonNode response = post("/link/token/create", body);
    JsonNode linkToken = response.get("link_token");
    if (linkToken == null || !StringUtils.hasText(linkToken.asString())) {
      throw new ProviderFailure(
          Kind.RETRYABLE, "RESPONSESTATUSEXCEPTION", "Plaid did not return a link token.");
    }
    return new BankLinkSession(linkToken.asString());
  }

  @Override
  public BankLinkSession startRepair(String userId, BankCredential credential) {
    String accessToken = credential.value();
    Map<String, Object> body = baseBody();
    body.put("access_token", accessToken);
    body.put("client_name", "Fundleaf");
    body.put("country_codes", settings.countryCodes());
    body.put("language", settings.language());
    body.put("user", Map.of("client_user_id", userId));
    if (StringUtils.hasText(settings.webhookUrl())) {
      body.put("webhook", settings.webhookUrl());
    } else {
      logger.warn(
          "PLAID_WEBHOOK_URL is not configured; update-mode link tokens are created WITHOUT a"
              + " webhook URL and Plaid will not send LOGIN_REPAIRED webhooks for the repaired"
              + " item.");
    }

    JsonNode response = post("/link/token/create", body);
    JsonNode linkToken = response.get("link_token");
    if (linkToken == null || !StringUtils.hasText(linkToken.asString())) {
      throw new ProviderFailure(
          Kind.RETRYABLE, "RESPONSESTATUSEXCEPTION", "Plaid did not return a link token.");
    }
    return new BankLinkSession(linkToken.asString());
  }

  @Override
  public Exchange exchange(String publicToken) {
    Map<String, Object> body = baseBody();
    body.put("public_token", publicToken);
    var response = post("/item/public_token/exchange", body);
    String id = response.path("item_id").asString(null);
    String token = response.path("access_token").asString(null);
    return new Exchange(
        reference(id),
        token == null ? null : new BankCredential(token),
        response.path("request_id").asString(null));
  }

  @Override
  public Page fetch(
      BankReference connection, BankCredential credential, SyncCheckpoint checkpoint) {
    if (!PROVIDER.equals(connection.provider()))
      throw new IllegalArgumentException("Incorrect provider");
    Map<String, Object> body = baseBody();
    body.put("access_token", credential.value());
    body.put("count", SYNC_COUNT);
    if (checkpoint != null && StringUtils.hasText(checkpoint.value())) {
      body.put("cursor", checkpoint.value());
    }
    JsonNode response = post("/transactions/sync", body);
    JsonNode cursor = response.path("next_cursor");
    if (!cursor.isMissingNode() && !cursor.isNull() && !cursor.isString()) {
      throw invalidSyncPage();
    }
    String nextCursor = cursor.asString(null);
    JsonNode continuation = response.path("has_more");
    if (!continuation.isBoolean()) throw invalidSyncPage();
    boolean hasMore = continuation.asBoolean();
    if (hasMore && !StringUtils.hasText(nextCursor)) {
      throw new ProviderFailure(
          Kind.RETRYABLE, "RESPONSESTATUSEXCEPTION", "Plaid pagination cursor is missing.");
    }

    Map<BankReference, AccountKind> accounts = new HashMap<>();
    for (JsonNode account : nodes(response, "accounts")) {
      String id = account.path("account_id").asString(null);
      var kind =
          PlaidTaxonomy.accountKind(
              account.path("type").asString(null), account.path("subtype").asString(null));
      if (StringUtils.hasText(id) && kind != null) accounts.put(reference(id), kind);
    }

    return new Page(
        transactionNodes(response, "added").stream().map(this::toTransaction).toList(),
        transactionNodes(response, "modified").stream().map(this::toTransaction).toList(),
        transactionNodes(response, "removed").stream()
            .map(PlaidBankGateway::transactionReference)
            .toList(),
        Map.copyOf(accounts),
        StringUtils.hasText(nextCursor) ? new SyncCheckpoint(nextCursor) : null,
        hasMore);
  }

  private ImportedTransaction toTransaction(JsonNode node) {
    String name = node.path("merchant_name").asText(null);
    if (!StringUtils.hasText(name)) name = node.path("name").asText(null);

    String rawCategory = readCategory(node);
    String detailed = readPfcDetailed(node);
    JsonNode rawAmount = node.path("amount");
    if (!rawAmount.isNumber()) throw invalidSyncPage();
    double amount = rawAmount.asDouble();
    if (!Double.isFinite(amount)) throw invalidSyncPage();
    JsonNode pfc = node.path("personal_finance_category");
    return new ImportedTransaction(
        transactionReference(node),
        reference(node.path("account_id").asText(null)),
        reference(node.path("pending_transaction_id").asText(null)),
        name,
        categories.toReadableCategory(rawCategory),
        parseDate(node),
        parsePostedDate(node),
        node.has("pending") ? node.path("pending").asBoolean(false) : null,
        amount,
        node.path("iso_currency_code").asText(null),
        node.path("unofficial_currency_code").asText(null),
        PlaidTaxonomy.evidence(
            name,
            rawCategory,
            detailed,
            pfc.path("primary").asText(null),
            pfc.path("confidence_level").asText(null),
            node.path("transaction_code").asText(null),
            amount,
            false),
        new Metadata(
            rawCategory,
            detailed,
            node.path("transaction_code").asText(null),
            pfc.path("primary").asText(null),
            pfc.path("confidence_level").asText(null)));
  }

  public static BankReference reference(String value) {
    return value == null ? null : new BankReference(PROVIDER, value);
  }

  private Map<String, Object> baseBody() {
    Map<String, Object> body = new HashMap<>();
    body.put("client_id", settings.clientId());
    body.put("secret", settings.secret());
    return body;
  }

  private JsonNode post(String path, Map<String, Object> body) {
    try {
      JsonNode response =
          plaidRestClient
              .post()
              .uri(path)
              .contentType(MediaType.APPLICATION_JSON)
              .body(body)
              .retrieve()
              .body(JsonNode.class);
      if (response == null) {
        throw new ProviderFailure(
            Kind.RETRYABLE, "RESPONSESTATUSEXCEPTION", "Empty response from Plaid.");
      }
      if (response.has("error_type")) {
        throw plaidError(200, response);
      }
      return response;
    } catch (RestClientResponseException ex) {
      // Preserve the upstream status for retry classification.
      String errorBody = ex.getResponseBodyAsString();
      logger.error("Plaid request '{}' failed with HTTP {}", path, ex.getStatusCode().value());
      throw plaidError(ex.getStatusCode().value(), errorBody);
    } catch (RestClientException ex) {
      // Network-level failure (connect timeout, DNS, connection refused) —
      // not a Plaid error response.
      logger.error("Plaid request '{}' failed ({})", path, ex.getClass().getSimpleName());
      throw new ProviderFailure(
          Kind.RETRYABLE,
          "RESPONSESTATUSEXCEPTION",
          "Plaid is temporarily unavailable, please try again.");
    }
  }

  private static ProviderFailure plaidError(int status, JsonNode body) {
    String code = body.path("error_code").asString("unknown");
    Kind kind =
        switch (code) {
          case "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION" -> Kind.RESTART_SEQUENCE;
          case "ITEM_LOGIN_REQUIRED" -> Kind.REAUTHORIZATION_REQUIRED;
          case "INVALID_ACCESS_TOKEN" -> Kind.INVALID_CREDENTIAL;
          default ->
              status == 429 || status >= 500 || TRANSIENT_CODES.contains(code)
                  ? Kind.RETRYABLE
                  : Kind.PERMANENT;
        };
    String reason =
        kind == Kind.RESTART_SEQUENCE
            ? "Plaid mutated transactions during pagination"
            : "Plaid request failed.";
    return new ProviderFailure(kind, code, reason);
  }

  private static ProviderFailure plaidError(int status, String body) {
    if (StringUtils.hasText(body)) {
      try {
        return plaidError(status, ERROR_BODY_MAPPER.readTree(body));
      } catch (JacksonException ignored) {
        return new ProviderFailure(
            status == 429 || status >= 500 ? Kind.RETRYABLE : Kind.PERMANENT,
            "HTTP_" + status,
            "Plaid request failed.");
      }
    }
    return new ProviderFailure(
        status == 429 || status >= 500 ? Kind.RETRYABLE : Kind.PERMANENT,
        "HTTP_" + status,
        "Plaid request failed.");
  }

  private static List<JsonNode> transactionNodes(JsonNode response, String field) {
    if (!response.path(field).isArray()) throw invalidSyncPage();
    return nodes(response, field);
  }

  private static BankReference transactionReference(JsonNode node) {
    JsonNode id = node.path("transaction_id");
    if (!id.isString() || !StringUtils.hasText(id.asString())) throw invalidSyncPage();
    return reference(id.asString());
  }

  private static ProviderFailure invalidSyncPage() {
    return new ProviderFailure(Kind.RETRYABLE, "INVALID_SYNC_PAGE", "Invalid bank sync response.");
  }

  private static List<JsonNode> nodes(JsonNode root, String field) {
    List<JsonNode> out = new ArrayList<>();
    JsonNode arr = root.get(field);
    if (arr != null && arr.isArray()) {
      arr.forEach(out::add);
    }
    return out;
  }

  private static String readPfcDetailed(JsonNode node) {
    JsonNode personalFinance = node.get("personal_finance_category");
    if (personalFinance != null) {
      String value = personalFinance.path("detailed").asText(null);
      if (StringUtils.hasText(value)) {
        return value;
      }
    }
    return null;
  }

  private static String readCategory(JsonNode node) {
    JsonNode personalFinance = node.get("personal_finance_category");
    if (personalFinance != null) {
      // Prefer the fine-grained code, fall back to the hierarchical one.
      for (String key : List.of("primary", "detailed", "subcategory")) {
        String value = personalFinance.path(key).asText(null);
        if (StringUtils.hasText(value)) {
          return value;
        }
      }
    }
    JsonNode legacy = node.get("category");
    if (legacy != null && legacy.isArray() && legacy.size() > 0) {
      return legacy.get(0).asText("Other");
    }
    return "Other";
  }

  private static LocalDate parsePostedDate(JsonNode node) {
    try {
      return LocalDate.parse(node.path("date").asText(""), PLAID_DATE);
    } catch (java.time.format.DateTimeParseException ex) {
      return null;
    }
  }

  private static Instant parseDate(JsonNode node) {
    // Prefer the transaction timestamp when Plaid provides one
    // (authorized_datetime is the current field; datetime is its deprecated
    // alias). Preserving the time-of-day lets reconnect matching tell apart
    // multiple same-day transactions instead of relying on day-level data.
    for (String field : List.of("authorized_datetime", "datetime")) {
      String raw = node.path(field).asText(null);
      if (StringUtils.hasText(raw)) {
        try {
          return Instant.from(ISO_OFFSET.parse(raw));
        } catch (Exception ignored) {
          // fall through to the next field
        }
      }
    }
    String rawDate = node.path("date").asText(null);
    if (StringUtils.hasText(rawDate)) {
      try {
        return LocalDate.parse(rawDate, PLAID_DATE).atStartOfDay().toInstant(ZoneOffset.UTC);
      } catch (Exception ignored) {
        // fall through
      }
    }
    throw invalidSyncPage();
  }
}
