package com.fintechapp.fintech_api.accountsetup.domain;

import java.math.BigDecimal;
import java.util.Currency;
import java.util.Locale;

public record SetupSettings(double monthlyIncome, String currency) {
  public SetupSettings {
    if (!Double.isFinite(monthlyIncome) || monthlyIncome < 0) throw new InvalidIncome();
    if (currency == null) throw new InvalidCurrency();
    currency = currency.toUpperCase(Locale.ROOT);
    try {
      Currency.getInstance(currency);
    } catch (IllegalArgumentException exception) {
      throw new InvalidCurrency();
    }
  }

  public static SetupSettings from(BigDecimal monthlyIncome, String currency) {
    if (monthlyIncome == null) throw new InvalidIncome();
    return new SetupSettings(monthlyIncome.doubleValue(), currency);
  }

  public static final class InvalidIncome extends RuntimeException {}

  public static final class InvalidCurrency extends RuntimeException {}
}
