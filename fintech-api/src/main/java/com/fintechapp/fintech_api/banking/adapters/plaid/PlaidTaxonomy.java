package com.fintechapp.fintech_api.banking.adapters.plaid;

import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.Evidence;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.RepaymentSignal;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

public final class PlaidTaxonomy {
  private static final Pattern REFUND = Pattern.compile("\\bREFUND\\b", Pattern.CASE_INSENSITIVE);
  private static final Set<String> EXPENSE_CATEGORIES =
      Set.of(
          "BANK_FEES",
          "ENTERTAINMENT",
          "FOOD_AND_DRINK",
          "GENERAL_MERCHANDISE",
          "GENERAL_SERVICES",
          "HOME_IMPROVEMENT",
          "MEDICAL",
          "PERSONAL_CARE",
          "RENT_AND_UTILITIES",
          "TRANSPORTATION",
          "TRAVEL");

  public static final String CREDIT_CARD_PAYMENT = "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT";
  private static final Set<String> PAYMENT_CONFIDENCE = Set.of("", "HIGH", "VERY_HIGH");
  private static final Set<String> PAYMENT_CODES =
      Set.of("", "PAYMENT", "BILL PAYMENT", "DIRECT DEBIT", "STANDING ORDER", "TRANSFER", "CHEQUE");

  public static AccountKind accountKind(String type, String subtype) {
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

  private PlaidTaxonomy() {}

  public static Evidence evidence(
      String name,
      String category,
      String detailed,
      String primary,
      String confidence,
      String institutionCode,
      double amount,
      boolean transfer) {
    String detail = normalize(detailed);
    String broad = normalize(category);
    String major = normalize(primary);
    boolean income =
        detail.startsWith("INCOME_")
            || broad.startsWith("INCOME")
            || Set.of("TRANSFER_IN_DEPOSIT", "TRANSFER_IN_PAYROLL", "TRANSFER_IN_ACCOUNT_TRANSFER")
                .contains(detail);
    boolean expenseCategory =
        EXPENSE_CATEGORIES.stream()
            .anyMatch(code -> broad.equals(code) || detail.startsWith(code + "_"));
    boolean refund =
        !(amount >= 0)
            && !transfer
            && ("refund".equalsIgnoreCase(institutionCode)
                || Set.of("TRANSFER_IN_REFUND", "TRANSFER_REFUND").contains(detail)
                || (!income
                    && (expenseCategory || literalRefund(name) || literalRefund(category))));
    RepaymentSignal signal = RepaymentSignal.CONTRADICTORY;
    if (CREDIT_CARD_PAYMENT.equals(detail) && (major.isEmpty() || major.equals("LOAN_PAYMENTS"))) {
      signal = RepaymentSignal.EXPLICIT_CARD_REPAYMENT;
    } else if (detail.equals("TRANSFER_IN_ACCOUNT_TRANSFER")
        && (major.isEmpty() || major.equals("TRANSFER_IN"))) {
      signal = RepaymentSignal.CARD_BALANCE_CREDIT;
    } else if (detail.isEmpty() && major.isEmpty()) {
      signal = RepaymentSignal.NO_CATEGORY;
    }
    return new Evidence(
        transfer,
        refund,
        income,
        PAYMENT_CONFIDENCE.contains(normalize(confidence)),
        PAYMENT_CODES.contains(normalize(institutionCode)),
        signal);
  }

  private static boolean literalRefund(String value) {
    return value != null && REFUND.matcher(value).find();
  }

  private static String normalize(String value) {
    return value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
  }
}
