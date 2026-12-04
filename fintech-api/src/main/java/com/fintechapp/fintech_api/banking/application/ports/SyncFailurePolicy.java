package com.fintechapp.fintech_api.banking.application.ports;

public interface SyncFailurePolicy {
  enum Disposition {
    ACTION_REQUIRED,
    RETRY,
    FAIL
  }

  record Failure(Disposition disposition, String code) {}

  Failure classify(RuntimeException exception);
}
