package com.fintechapp.fintech_api.ledger.domain;

/** Sign conventions for the existing signed ledger amounts. */
public record TransactionAmount(double amount, boolean expense) {
  public boolean isExpenseCredit() {
    return expense && amount < 0;
  }
}
