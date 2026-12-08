package com.fintechapp.fintech_api.budgeting.domain;

/** Limit policy for an existing budget with an owner-scoped spending total. */
public record BudgetLimit(double amount) {
  public boolean isBelowRecordedSpending(double spent) {
    return amount < spent;
  }
}
