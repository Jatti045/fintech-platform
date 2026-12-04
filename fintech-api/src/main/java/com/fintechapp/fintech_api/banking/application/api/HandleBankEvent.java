package com.fintechapp.fintech_api.banking.application.api;

import com.fintechapp.fintech_api.banking.domain.BankReference;

public interface HandleBankEvent {
  enum Event {
    TRANSACTIONS_AVAILABLE,
    REAUTHORIZATION_REQUIRED,
    REAUTHORIZATION_COMPLETED,
    PERMISSION_REVOKED
  }

  void handle(BankReference connection, Event event);
}
