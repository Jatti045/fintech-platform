package com.fintechapp.fintech_api.service;

import com.fintechapp.fintech_api.categorization.domain.AccountKind;
import com.fintechapp.fintech_api.model.Transaction;
import com.fintechapp.fintech_api.model.TransactionType;
import com.fintechapp.fintech_api.service.PlaidTransactionIngestService.PlaidTransaction;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/** Explicit candidate policy. Categories describe intent, never ownership or a pair. */
public final class PlaidTransferDetector {
  static final String CREDIT_CARD_PAYMENT = "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT";
  private static final Set<String> PAYMENT_CONFIDENCE = Set.of("", "HIGH", "VERY_HIGH");
  private static final Set<String> PAYMENT_CODES =
      Set.of("", "PAYMENT", "BILL PAYMENT", "DIRECT DEBIT", "STANDING ORDER", "TRANSFER", "CHEQUE");
  private static final Pattern NON_TRANSFER_NAME =
      Pattern.compile(
          "\\b(?:PAYROLL|SALARY|REFUND|REIMBURSEMENT|REIMBURSE|ATM|VENMO|PAYPAL|CASH APP|CASH"
              + " WITHDRAWAL)\\b",
          Pattern.CASE_INSENSITIVE);

  private PlaidTransferDetector() {}

  static AccountKind readAccountKind(String type, String subtype) {
    return switch (normalize(type)) {
      case "" -> null;
      case "DEPOSITORY" -> AccountKind.DEPOSITORY;
      case "CREDIT" ->
          switch (normalize(subtype)) {
            case "CREDIT CARD" -> AccountKind.CREDIT_CARD;
            case "", "OTHER" -> null;
            default -> AccountKind.OTHER;
          };
      default -> AccountKind.OTHER;
    };
  }

  /**
   * Debt settlement is identifiable on either leg, independent of visibility into the purchases.
   */
  static boolean isCreditCardPayment(PlaidTransaction tx, AccountKind account) {
    return isCreditCardPayment(tx, account, false);
  }

  static boolean isCreditCardPayment(
      PlaidTransaction tx, AccountKind account, boolean previouslyConfirmed) {
    String primary = normalize(tx.pfcPrimary());
    String detailed = normalize(tx.plaidPfcDetailed());
    if (!Double.isFinite(tx.amount())
        || tx.amount() == 0
        || !PAYMENT_CONFIDENCE.contains(normalize(tx.pfcConfidence()))
        || !PAYMENT_CODES.contains(normalize(tx.transactionCode()))
        || account == AccountKind.OTHER
        || tx.amount() < 0 && account == AccountKind.DEPOSITORY) {
      return false;
    }
    if (CREDIT_CARD_PAYMENT.equals(detailed))
      return primary.isEmpty() || primary.equals("LOAN_PAYMENTS");
    // An account-transfer credit on a known card reduces the card balance.
    if (tx.amount() < 0
        && account == AccountKind.CREDIT_CARD
        && detailed.equals("TRANSFER_IN_ACCOUNT_TRANSFER")) {
      return primary.isEmpty() || primary.equals("TRANSFER_IN");
    }
    return previouslyConfirmed
        && detailed.isEmpty()
        && primary.isEmpty()
        && !PlaidRefundDetector.hasIncomeEvidence(tx)
        && !PlaidRefundDetector.isRefund(tx);
  }

  public static boolean isCandidate(Transaction transaction) {
    if (transaction.isExpenseCredit()) return false;
    // Contradictory, identifiable activity must not vanish even if Plaid's
    // transfer category is wrong. Names never positively establish a pair.
    String providerName =
        transaction.getProviderName() != null
            ? transaction.getProviderName()
            : transaction.getName();
    if (providerName != null && NON_TRANSFER_NAME.matcher(providerName).find()) {
      return false;
    }
    if (transaction.isCreditCardPayment()) return true;
    String detailed = transaction.getPlaidPfcDetailed();
    if (detailed == null) {
      return false;
    }
    String code = normalize(detailed);
    // Explicit PFC codes seen in the project's fixtures. Unknown codes fail closed.
    // Broad TRANSFER_IN/OUT, deposits, payroll, refunds, cash and P2P are not accepted.
    return switch (code) {
      case "TRANSFER_IN_ACCOUNT_TRANSFER" -> transaction.getType() == TransactionType.INCOME;
      case "TRANSFER_OUT_ACCOUNT_TRANSFER" -> transaction.getType() == TransactionType.EXPENSE;
      default -> false;
    };
  }

  static boolean compatiblePair(Transaction a, Transaction b) {
    if (a.isCreditCardPayment() == b.isCreditCardPayment()) return true;
    Transaction generic = a.isCreditCardPayment() ? b : a;
    // The same amount and date on a known unrelated account cannot corroborate a repayment.
    String kind = generic.getPlaidAccountKind();
    AccountKind expected =
        generic.getType() == TransactionType.INCOME
            ? AccountKind.CREDIT_CARD
            : AccountKind.DEPOSITORY;
    return kind == null || expected.name().equals(kind);
  }

  private static String normalize(String value) {
    return value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
  }
}
