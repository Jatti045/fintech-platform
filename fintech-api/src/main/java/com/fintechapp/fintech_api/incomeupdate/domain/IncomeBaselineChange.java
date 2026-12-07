package com.fintechapp.fintech_api.incomeupdate.domain;

import java.time.YearMonth;

public record IncomeBaselineChange(YearMonth period, double amount) {
  public IncomeBaselineChange {
    validateAmount(amount);
    if (period == null) throw new MissingPeriod();
    if (period.getYear() <= 0) throw new InvalidPeriod();
  }

  public static IncomeBaselineChange from(Double amount, Integer month, Integer year) {
    if (amount == null) throw new MissingAmount();
    validateAmount(amount);
    if (month == null || year == null) throw new MissingPeriod();
    if (month < 0 || month > 11 || year <= 0) throw new InvalidPeriod();
    return new IncomeBaselineChange(YearMonth.of(year, month + 1), amount);
  }

  private static void validateAmount(double amount) {
    if (!Double.isFinite(amount)) throw new NonfiniteAmount();
    if (amount < 0) throw new NegativeAmount();
  }

  public static final class MissingAmount extends RuntimeException {}

  public static final class NonfiniteAmount extends RuntimeException {}

  public static final class NegativeAmount extends RuntimeException {}

  public static final class MissingPeriod extends RuntimeException {}

  public static final class InvalidPeriod extends RuntimeException {}
}
