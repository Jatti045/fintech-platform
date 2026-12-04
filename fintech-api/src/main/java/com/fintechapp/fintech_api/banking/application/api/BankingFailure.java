package com.fintechapp.fintech_api.banking.application.api;

public final class BankingFailure extends RuntimeException {
  public enum Kind {
    UNAUTHENTICATED,
    LINK_RESTRICTED,
    INVALID_INPUT,
    NOT_FOUND,
    CONFLICT,
    REMOVED,
    UNCONFIRMED
  }

  private final Kind kind;

  public BankingFailure(Kind kind, String message) {
    super(message);
    this.kind = kind;
  }

  public Kind kind() {
    return kind;
  }
}
