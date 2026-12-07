package com.fintechapp.fintech_api.currencyupdate.domain;

import com.fintechapp.fintech_api.shared.domain.CurrencyCode;
import java.util.Locale;

public final class RequestedCurrency {
  private RequestedCurrency() {}

  public static String normalize(String currency) {
    if (currency == null || currency.isBlank()) throw new MissingCode();
    String code = currency.trim().toUpperCase(Locale.ROOT);
    try {
      return new CurrencyCode(code).value();
    } catch (IllegalArgumentException invalid) {
      throw new InvalidCode();
    }
  }

  public static final class MissingCode extends RuntimeException {}

  public static final class InvalidCode extends RuntimeException {}
}
