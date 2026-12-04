package com.fintechapp.fintech_api.banking.application.ports;

import com.fintechapp.fintech_api.banking.domain.BankCredential;

public interface BankRevocationGateway {
  void revoke(BankCredential credential);

  final class Failure extends RuntimeException {
    public Failure(String diagnosticCode) {
      super(diagnosticCode);
    }
  }
}
