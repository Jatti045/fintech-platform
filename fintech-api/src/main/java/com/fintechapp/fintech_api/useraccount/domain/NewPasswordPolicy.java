package com.fintechapp.fintech_api.useraccount.domain;

import java.nio.charset.StandardCharsets;

/** Acceptance rule for new credentials with the configured BCrypt encoder. */
public final class NewPasswordPolicy {
  public static final String LENGTH_MESSAGE =
      "Password must be at least 6 characters and at most 72 UTF-8 bytes.";

  private NewPasswordPolicy() {}

  public static boolean accepts(String password) {
    return password != null
        && !password.isBlank()
        && password.length() >= 6
        && password.getBytes(StandardCharsets.UTF_8).length <= 72;
  }
}
