package com.fintechapp.fintech_api.shared.domain;

/** Canonical account currency syntax. Specific workflows may also require an ISO currency. */
public record CurrencyCode(String value) {
  public CurrencyCode {
    if (value == null || !value.matches("[A-Z]{3}")) {
      throw new IllegalArgumentException("Invalid currency code");
    }
  }
}
