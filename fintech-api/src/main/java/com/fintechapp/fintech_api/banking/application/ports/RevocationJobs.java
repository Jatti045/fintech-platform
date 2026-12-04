package com.fintechapp.fintech_api.banking.application.ports;

import java.util.Optional;

public interface RevocationJobs {
  record Claim(String id, String encryptedToken, int attemptCount, String owner) {
    @Override
    public String toString() {
      return "Revocation claim " + id;
    }
  }

  int enqueueForUser(String owner);

  void enqueueForItem(String localId);

  Optional<Claim> claimNext();

  boolean complete(Claim claim);

  boolean retry(Claim claim, String diagnosticCode);
}
