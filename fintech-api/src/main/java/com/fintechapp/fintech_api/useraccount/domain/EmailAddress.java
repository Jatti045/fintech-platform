package com.fintechapp.fintech_api.useraccount.domain;

import java.util.Locale;

/** The canonical account key used by local password registration, login and recovery. */
public record EmailAddress(String value) {
  public EmailAddress {
    if (value == null || value.isBlank()) {
      throw new IllegalArgumentException("Email is required.");
    }
    value = value.trim().toLowerCase(Locale.ROOT);
  }
}
