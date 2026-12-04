package com.fintechapp.fintech_api.banking.infrastructure.ledger;

import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidTransferDetector;
import com.fintechapp.fintech_api.banking.application.api.BankLedgerMaintenance;
import com.fintechapp.fintech_api.banking.domain.InternalTransferPairs;
import com.fintechapp.fintech_api.banking.domain.InternalTransferPairs.Leg;
import com.fintechapp.fintech_api.model.Budget;
import com.fintechapp.fintech_api.model.Transaction;
import com.fintechapp.fintech_api.model.TransactionType;
import com.fintechapp.fintech_api.repository.BudgetRepository;
import com.fintechapp.fintech_api.repository.TransactionRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.service.FinancialCacheInvalidator;
import com.fintechapp.fintech_api.service.TransactionClassificationService;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Recomputes mutually unique internal transfer pairs alongside repayments already identified at
 * ingestion. Each movement remains visible in the ledger. Explicitly superseded pending versions
 * are retired before matching.
 */
@Service
public class InternalTransferReconciliationService implements BankLedgerMaintenance {
  private final TransactionClassificationService classification;

  private final TransactionRepository transactions;
  private final BudgetRepository budgets;
  private final UserRepository users;
  private final PlaidTransactionIngestService ingest;
  private final FinancialCacheInvalidator cacheInvalidator;

  public InternalTransferReconciliationService(
      TransactionRepository transactions,
      BudgetRepository budgets,
      UserRepository users,
      PlaidTransactionIngestService ingest,
      FinancialCacheInvalidator cacheInvalidator,
      TransactionClassificationService classification) {
    this.classification = classification;
    this.transactions = transactions;
    this.budgets = budgets;
    this.users = users;
    this.ingest = ingest;
    this.cacheInvalidator = cacheInvalidator;
  }

  /** Caller acquires this BEFORE page/manual writes; different items share the same lock. */
  @Transactional
  public void lockUser(String userId) {
    users
        .findByIdForUpdate(userId)
        .orElseThrow(() ->
            new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.UNAUTHORIZED, "User not authenticated"));
  }

  /** Reevaluate even a lone surviving leg, after every page mutation has been flushed. */
  @Transactional
  public void reconcile(String userId) {
    lockUser(userId);
    transactions.flush();
    reconcile(userId, false);
  }

  /**
   * Explicit, opt-in history maintenance. No Plaid fetch or automatic startup backfill. Only
   * metadata-complete, unambiguous pairs are newly classified; other historical decisions remain
   * unchanged. Affected budget totals are rebuilt from stored expenses.
   */
  @Transactional
  public void reconcileHistory(String userId) {
    lockUser(userId);
    transactions.flush();
    reconcile(userId, true);
  }

  private void reconcile(String userId, boolean historical) {
    List<Transaction> rows = new ArrayList<>(transactions.findTransferCandidates(userId));
    Set<String> retiredPendingIds = new HashSet<>();
    if (!historical) {
      Map<String, Transaction> pendingByPlaidId = new HashMap<>();
      for (Transaction tx : rows) {
        if (ownedBy(tx, userId)
            && Boolean.TRUE.equals(tx.getPlaidPending())
            && StringUtils.hasText(tx.getPlaidTransactionId())) {
          pendingByPlaidId.put(tx.getPlaidTransactionId(), tx);
        }
      }
      for (Transaction posted : rows) {
        Transaction pending = pendingByPlaidId.get(posted.getPlaidPendingTransactionId());
        if (ownedBy(posted, userId)
            && Boolean.FALSE.equals(posted.getPlaidPending())
            && StringUtils.hasText(posted.getPlaidTransactionId())
            && pending != null
            && !posted.getId().equals(pending.getId())
            && StringUtils.hasText(posted.getPlaidItemId())
            && posted.getPlaidItemId().equals(pending.getPlaidItemId())
            && StringUtils.hasText(posted.getPlaidAccountId())
            && posted.getPlaidAccountId().equals(pending.getPlaidAccountId())) {
          TransactionClassificationService.inherit(pending, posted);
          if (classification != null) classification.classify(posted, false);
          retiredPendingIds.add(pending.getPlaidTransactionId());
        }
      }
      if (!retiredPendingIds.isEmpty()) {
        // These are obsolete versions explicitly identified by Plaid,
        // not the two independently visible internal-transfer legs.
        ingest.removeByPlaidIds(new ArrayList<>(retiredPendingIds), userId);
        transactions.flush();
        rows.removeIf(tx -> retiredPendingIds.contains(tx.getPlaidTransactionId()));
      }
    }
    Set<String> replacedPendingIds = new HashSet<>();
    for (Transaction tx : rows) {
      if (ownedBy(tx, userId) && StringUtils.hasText(tx.getPlaidPendingTransactionId())) {
        replacedPendingIds.add(tx.getPlaidPendingTransactionId());
      }
    }
    List<Leg> candidates = new ArrayList<>();
    for (Transaction tx : rows) {
      if (!ownedBy(tx, userId)
          || !hasMatchingMetadata(tx)
          || !PlaidTransferDetector.isCandidate(tx)
          || Boolean.TRUE.equals(tx.getPlaidPending())
          || replacedPendingIds.contains(tx.getPlaidTransactionId())) {
        continue;
      }
      candidates.add(
          new Leg(
              tx.getId(),
              tx.getPlaidAccountId(),
              tx.getType() == TransactionType.EXPENSE,
              tx.getOriginalCurrency(),
              tx.getOriginalAmount(),
              day(tx),
              tx.isCreditCardPayment(),
              tx.getPlaidAccountKind()));
    }
    Set<String> matched = InternalTransferPairs.find(candidates);

    Set<String> affectedBudgets = new HashSet<>();
    Set<String> repairBudgets = new HashSet<>();
    boolean changed = !retiredPendingIds.isEmpty();
    for (Transaction tx : rows) {
      if (!ownedBy(tx, userId)) {
        continue;
      }
      boolean transfer = tx.isCreditCardPayment() || matched.contains(tx.getId());
      if (historical && !transfer) {
        continue; // incomplete/ambiguous historical rows are not guessed at
      }
      Budget oldBudget = tx.getBudget();
      if (historical && oldBudget != null) {
        affectedBudgets.add(oldBudget.getId());
      }
      if (transfer == tx.isTransfer() && !(transfer && oldBudget != null)) {
        continue;
      }
      if (tx.isTransfer() && oldBudget != null) {
        // Repair legacy manual-edit inconsistencies without guessing whether
        // the flagged row was already included in the cached budget total.
        repairBudgets.add(oldBudget.getId());
      }
      if (transfer) {
        if (!tx.isTransfer() && oldBudget != null && tx.getType() == TransactionType.EXPENSE) {
          budgets.decrementSpent(oldBudget.getId(), tx.getAmount());
          affectedBudgets.add(oldBudget.getId());
        }
        tx.setBudget(null);
      } else if (tx.getType() == TransactionType.EXPENSE) {
        if (classification != null) {
          tx.setTransfer(false);
          classification.classify(tx, false, false);
          changed = true;
          continue;
        }
        Budget budget = ingest.resolveOrCreateBudget(tx.getUser(), tx.getCategory(), tx.getDate());
        tx.setBudget(budget);
        budgets.incrementSpent(budget.getId(), tx.getAmount());
        affectedBudgets.add(budget.getId());
      }
      tx.setTransfer(transfer);
      transactions.save(tx);
      changed = true;
    }
    if (historical) {
      repairBudgets.addAll(affectedBudgets);
    }
    if (!repairBudgets.isEmpty()) {
      transactions.flush();
      for (String budgetId : repairBudgets) {
        budgets.recalculateSpent(budgetId);
      }
    }
    if (changed || !repairBudgets.isEmpty()) {
      cacheInvalidator.evictFinancialDataAfterCommit(userId);
    }
  }

  private static boolean ownedBy(Transaction tx, String userId) {
    return tx.getUser() != null && userId.equals(tx.getUser().getId());
  }

  private static boolean hasMatchingMetadata(Transaction tx) {
    return StringUtils.hasText(tx.getPlaidTransactionId())
        && StringUtils.hasText(tx.getPlaidItemId())
        && StringUtils.hasText(tx.getPlaidAccountId())
        && StringUtils.hasText(tx.getOriginalCurrency())
        && tx.getOriginalAmount() != null
        && Double.isFinite(tx.getOriginalAmount())
        && tx.getOriginalAmount() > 0
        && tx.getDate() != null
        && !java.time.Instant.EPOCH.equals(tx.getDate());
  }

  private static LocalDate day(Transaction tx) {
    return tx.getPlaidPostedDate() != null
        ? tx.getPlaidPostedDate()
        : LocalDate.ofInstant(tx.getDate(), ZoneOffset.UTC);
  }
}
