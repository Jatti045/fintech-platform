package com.fintechapp.fintech_api.banking.domain;

/** Short-lived authorization for opening a new or repair session in a native client. */
public record BankLinkSession(String token) {
  @Override
  public String toString() {
    return "[bank link session]";
  }
}
