package com.fintechapp.fintech_api.integration.service;

import static org.junit.jupiter.api.Assertions.*;

import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.InternalTransferReconciliationService;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.PlaidTransactionIngestService;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.PlaidTransactionIngestService.PlaidTransaction;
import com.fintechapp.fintech_api.integration.support.BaseIntegrationTest;
import com.fintechapp.fintech_api.model.Budget;
import com.fintechapp.fintech_api.model.Transaction;
import com.fintechapp.fintech_api.model.TransactionType;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.service.FinancialReportService;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

class PlaidCreditCardPaymentIntegrationTest extends BaseIntegrationTest {
  private static final String PAYMENT = "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT";
  private static final Instant OCTOBER = Instant.parse("2026-10-15T12:00:00Z");
  private static final Instant NOVEMBER = Instant.parse("2026-11-15T12:00:00Z");

  @Autowired private PlaidTransactionIngestService ingest;
  @Autowired private InternalTransferReconciliationService reconciliation;
  @Autowired private FinancialReportService reports;
  @Autowired private EntityManager em;
  @Autowired private DataSource dataSource;

  @Test
  void purchaseAndBothPaymentLegsProduceTwentyDollarsOfSpendingAndNoIncome() {
    User user = user();
    var purchase = entry("purchase", 20, OCTOBER, "FOOD_AND_DRINK_FAST_FOOD", true, "purchase");
    var debit = entry("debit", 20, OCTOBER, PAYMENT, false, "bill payment");
    var credit = entry("credit", -20, OCTOBER, PAYMENT, true, "transfer");
    apply(user, purchase, debit, credit);
    apply(user, purchase, debit, credit);

    var report = reports.facts(user, 2026, 9).report();
    assertEquals(20, report.summary().netSpent());
    assertEquals(0, report.summary().actualIncome());
    assertEquals(1, report.transactionCount());
    assertEquals(20, report.daily().stream().mapToDouble(d -> d.netSpent()).sum());
    assertEquals(20, report.categories().stream().mapToDouble(c -> c.netSpent()).sum());
    assertEquals(20, report.budgets().stream().mapToDouble(b -> b.spent()).sum());
    var storedBudgets = budgetRepository.findByUser_IdOrderByDateDesc(user.getId());
    assertEquals(1, storedBudgets.size());
    assertEquals(20, storedBudgets.get(0).getSpent());
    assertEquals(3, transactionRepository.findByUser_IdOrderByDateDesc(user.getId()).size());
    assertTrue(stored(user, "debit").isCreditCardPayment());
    assertTrue(stored(user, "credit").isCreditCardPayment());
    assertEquals(TransactionType.EXPENSE, stored(user, "debit").getType());
    assertEquals(TransactionType.INCOME, stored(user, "credit").getType());
  }

  @Test
  void multiplePurchasesAndPartialPaymentsKeepSpendingInPurchaseMonth() {
    User user = user();
    apply(
        user,
        entry("purchase-a", 8, OCTOBER, "FOOD_AND_DRINK_FAST_FOOD", true, "purchase"),
        entry("purchase-b", 12, OCTOBER, "FOOD_AND_DRINK_FAST_FOOD", true, "purchase"),
        entry("partial", 5, NOVEMBER, PAYMENT, false, "payment"),
        entry("remainder", 15, NOVEMBER, PAYMENT, false, "payment"),
        entry("card-credit", -15, NOVEMBER, "TRANSFER_IN_ACCOUNT_TRANSFER", true, "transfer"));
    assertEquals(20, reports.facts(user, 2026, 9).report().summary().netSpent());
    var later = reports.facts(user, 2026, 10).report();
    assertEquals(0, later.summary().netSpent());
    assertEquals(0, later.summary().actualIncome());
    assertTrue(later.budgets().isEmpty());
  }

  @Test
  void chequingOnlyRetainsKnownPaymentWithoutInventingCardPurchases() {
    User user = user();
    apply(
        user,
        entry("unlinked-card", 20, OCTOBER, PAYMENT, false, "bill payment"),
        entry("external-p2p", 25, OCTOBER, "TRANSFER_OUT_THIRD_PARTY_P2P", false, "transfer"),
        entry("income", -100, OCTOBER, "INCOME_WAGES", false, null));
    assertTrue(stored(user, "unlinked-card").isCreditCardPayment());
    assertNull(stored(user, "unlinked-card").getBudget());
    assertFalse(stored(user, "external-p2p").isTransfer());
    var report = reports.facts(user, 2026, 9).report();
    assertEquals(25, report.summary().netSpent());
    assertEquals(100, report.summary().actualIncome());
  }

  @Test
  void pendingPaymentIsSupersededAndStructuredCorrectionsRestoreOrdinarySpending() {
    User user = user();
    var pending =
        new PlaidTransaction(
            "pending",
            "Bank movement",
            OCTOBER,
            "LOAN_PAYMENTS",
            20,
            false,
            "USD",
            null,
            "chequing",
            "item",
            PAYMENT,
            true,
            null,
            null);
    apply(user, pending);
    var posted =
        new PlaidTransaction(
            "posted",
            "Bank movement",
            OCTOBER,
            "LOAN_PAYMENTS",
            20,
            false,
            "USD",
            null,
            "chequing",
            "item",
            PAYMENT,
            false,
            "pending",
            null);
    apply(user, posted);
    assertTrue(
        transactionRepository
            .findByPlaidTransactionIdAndUser_Id("pending", user.getId())
            .isEmpty());
    assertEquals(0, reports.facts(user, 2026, 9).report().summary().netSpent());
    apply(user, entry("posted", 20, OCTOBER, null, false, null));
    assertTrue(stored(user, "posted").isCreditCardPayment());

    apply(
        user,
        entry("posted", 20, OCTOBER, PAYMENT, false, "purchase"),
        entry("fee", 5, OCTOBER, PAYMENT, true, "late fee"),
        entry("refund", -2, OCTOBER, PAYMENT, true, "refund"));
    assertFalse(stored(user, "posted").isTransfer());
    assertTrue(stored(user, "refund").isExpenseCredit());
    assertEquals(23, reports.facts(user, 2026, 9).report().summary().netSpent());
    assertEquals(0, reports.facts(user, 2026, 9).report().summary().actualIncome());
    assertEquals(
        23,
        budgetRepository.findByUser_IdOrderByDateDesc(user.getId()).stream()
            .mapToDouble(Budget::getSpent)
            .sum());
  }

  @Test
  void migrationRepairsExplicitLegacyRowsAndPreservesUserChoicesOnRepeat() {
    User user = user();
    Budget groceries = createBudget(user, "Groceries", 100, Instant.parse("2026-10-01T00:00:00Z"));
    groceries.setSpent(40);
    createTransaction(
        user, groceries, "Purchase", OCTOBER, "Groceries", TransactionType.EXPENSE, 20);
    Transaction debit =
        createTransaction(
            user,
            groceries,
            "User's payment name",
            OCTOBER,
            "User category",
            TransactionType.EXPENSE,
            20);
    debit.setNameOverride(debit.getName());
    debit.setCategoryOverride(debit.getCategory());
    debit.setBudgetOverrideId(groceries.getId());
    debit.setBudgetOverrideCategory(groceries.getCategory());
    debit.setDescription("Keep this note");
    debit.setPlaidTransactionId("historical-debit");
    debit.setPlaidPfcDetailed(PAYMENT);
    Transaction credit =
        createTransaction(user, null, "Credit", OCTOBER, "Loans", TransactionType.INCOME, 20);
    credit.setPlaidTransactionId("historical-credit");
    credit.setPlaidPfcDetailed(PAYMENT);
    Transaction unknown =
        createTransaction(user, null, "Unknown", OCTOBER, "Other", TransactionType.INCOME, 12);
    unknown.setPlaidTransactionId("historical-unknown");

    em.flush();
    em.createNativeQuery("ALTER TABLE transactions ALTER COLUMN credit_card_payment DROP NOT NULL")
        .executeUpdate();
    em.createNativeQuery("UPDATE transactions SET credit_card_payment = NULL WHERE user_id = :user")
        .setParameter("user", user.getId())
        .executeUpdate();
    var migration =
        new ResourceDatabasePopulator(
            new ClassPathResource("db/migration/V35__classify_credit_card_repayments.sql"));
    migration.execute(dataSource);
    migration.execute(dataSource);
    em.clear();

    Transaction repaired = stored(user, "historical-debit");
    assertTrue(repaired.isCreditCardPayment());
    assertTrue(stored(user, "historical-credit").isTransfer());
    assertFalse(stored(user, "historical-unknown").isTransfer());
    assertNull(repaired.getBudget());
    assertEquals("User's payment name", repaired.getNameOverride());
    assertEquals("User category", repaired.getCategoryOverride());
    assertEquals(groceries.getId(), repaired.getBudgetOverrideId());
    assertEquals("Keep this note", repaired.getDescription());
    assertEquals(20, budgetRepository.findById(groceries.getId()).orElseThrow().getSpent());
    assertEquals(20, reports.facts(user, 2026, 9).report().summary().netSpent());
    assertEquals(12, reports.facts(user, 2026, 9).report().summary().actualIncome());
  }

  private User user() {
    return createUser(
        "payment-" + UUID.randomUUID() + "@example.com", "Password123!", "PaymentTest");
  }

  private void apply(User user, PlaidTransaction... batch) {
    reconciliation.lockUser(user.getId());
    ingest.upsertAddedBatch(user, List.of(batch));
    reconciliation.reconcile(user.getId());
    em.flush();
    em.clear();
  }

  private Transaction stored(User user, String plaidId) {
    return transactionRepository
        .findByPlaidTransactionIdAndUser_Id(plaidId, user.getId())
        .orElseThrow();
  }

  private PlaidTransaction entry(
      String id, double amount, Instant date, String detailed, boolean card, String code) {
    String primary =
        detailed == null ? null : detailed.equals(PAYMENT) ? "LOAN_PAYMENTS" : detailed;
    if ("TRANSFER_IN_ACCOUNT_TRANSFER".equals(detailed)) primary = "TRANSFER_IN";
    return new PlaidTransaction(
        id,
        "Bank movement",
        date,
        primary,
        amount,
        false,
        "USD",
        null,
        card ? "card" : "chequing",
        "item",
        detailed,
        false,
        null,
        LocalDate.ofInstant(date, ZoneOffset.UTC),
        code,
        primary,
        detailed == null ? null : "HIGH",
        card ? AccountKind.CREDIT_CARD : AccountKind.DEPOSITORY);
  }
}
