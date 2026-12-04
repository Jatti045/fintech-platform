package com.fintechapp.fintech_api.banking.domain;

import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.Evidence;

public record ImportedLedgerTreatment(boolean repayment, boolean refund) {
  public static ImportedLedgerTreatment classify(
      double amount,
      Evidence evidence,
      AccountKind account,
      boolean previouslyConfirmedRepayment,
      boolean previouslyRefund) {
    boolean repayment = isRepayment(amount, evidence, account, previouslyConfirmedRepayment);
    boolean refund =
        !repayment
            && (evidence.refund()
                || (previouslyRefund
                    && amount < 0
                    && !evidence.knownTransfer()
                    && !evidence.income()));
    return new ImportedLedgerTreatment(repayment, refund);
  }

  private static boolean isRepayment(
      double amount, Evidence evidence, AccountKind account, boolean previouslyConfirmed) {
    if (!Double.isFinite(amount)
        || amount == 0
        || !evidence.eligibleRepaymentConfidence()
        || !evidence.eligibleRepaymentCode()
        || account == AccountKind.OTHER
        || (amount < 0 && account == AccountKind.DEPOSITORY)) {
      return false;
    }
    return switch (evidence.repayment()) {
      case EXPLICIT_CARD_REPAYMENT -> true;
      case CARD_BALANCE_CREDIT -> amount < 0 && account == AccountKind.CREDIT_CARD;
      case NO_CATEGORY -> previouslyConfirmed && !evidence.income() && !evidence.refund();
      case CONTRADICTORY -> false;
    };
  }
}
