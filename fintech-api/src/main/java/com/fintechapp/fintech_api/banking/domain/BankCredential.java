package com.fintechapp.fintech_api.banking.domain;

/** The secret an adapter needs to access an authorized bank connection. */
public record BankCredential(String value) {
  @Override
  public String toString() {
    return "[redacted]";
  }
}
