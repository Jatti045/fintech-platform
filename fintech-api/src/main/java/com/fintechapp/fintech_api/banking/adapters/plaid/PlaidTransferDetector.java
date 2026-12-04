package com.fintechapp.fintech_api.banking.adapters.plaid;

import com.fintechapp.fintech_api.model.Transaction;
import com.fintechapp.fintech_api.model.TransactionType;
import java.util.Locale;
import java.util.regex.Pattern;

/** Explicit candidate policy. Categories describe intent, never ownership or a pair. */
public final class PlaidTransferDetector {
  private static final Pattern NON_TRANSFER_NAME =
      Pattern.compile(
          "\\b(?:PAYROLL|SALARY|REFUND|REIMBURSEMENT|REIMBURSE|ATM|VENMO|PAYPAL|CASH APP|CASH"
              + " WITHDRAWAL)\\b",
          Pattern.CASE_INSENSITIVE);

  private PlaidTransferDetector() {}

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

  private static String normalize(String value) {
    return value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
  }
}
