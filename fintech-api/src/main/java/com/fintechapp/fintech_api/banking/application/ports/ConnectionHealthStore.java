package com.fintechapp.fintech_api.banking.application.ports;

import com.fintechapp.fintech_api.banking.domain.BankReference;

public interface ConnectionHealthStore {
  boolean markExpired(BankReference reference);

  boolean markRepaired(BankReference reference);

  void removeRevoked(BankReference reference);
}
