package com.fintechapp.fintech_api.banking.domain;

import java.time.Instant;
import java.time.LocalDate;

public record ImportedTransaction(
    BankReference source,
    BankReference account,
    BankReference pendingSource,
    String name,
    String category,
    Instant date,
    LocalDate postedDate,
    Boolean pending,
    double signedAmount,
    String isoCurrency,
    String alternativeCurrency,
    Evidence evidence,
    Provenance provenance) {

  public enum AccountKind {
    DEPOSITORY,
    CREDIT_CARD,
    OTHER
  }

  public enum RepaymentSignal {
    EXPLICIT_CARD_REPAYMENT,
    CARD_BALANCE_CREDIT,
    NO_CATEGORY,
    CONTRADICTORY
  }

  public record Evidence(
      boolean knownTransfer,
      boolean refund,
      boolean income,
      boolean eligibleRepaymentConfidence,
      boolean eligibleRepaymentCode,
      RepaymentSignal repayment) {}

  /** Optional provider evidence retained by persistence. Domain decisions never inspect it. */
  public interface Provenance {}
}
