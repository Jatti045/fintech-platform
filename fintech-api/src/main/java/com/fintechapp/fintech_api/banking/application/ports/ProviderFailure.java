package com.fintechapp.fintech_api.banking.application.ports;

/** Actionable outcome; the diagnostic code can be recorded by an operational adapter. */
public class ProviderFailure extends RuntimeException {
  public enum Kind {
    RETRYABLE,
    REAUTHORIZATION_REQUIRED,
    INVALID_CREDENTIAL,
    RESTART_SEQUENCE,
    PERMANENT
  }

  private final Kind kind;
  private final String diagnosticCode;

  public ProviderFailure(Kind kind, String diagnosticCode, String message) {
    super(message);
    this.kind = kind;
    this.diagnosticCode = diagnosticCode;
  }

  public Kind kind() {
    return kind;
  }

  public String diagnosticCode() {
    return diagnosticCode;
  }
}
