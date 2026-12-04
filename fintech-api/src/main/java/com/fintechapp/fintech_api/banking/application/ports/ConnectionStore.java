package com.fintechapp.fintech_api.banking.application.ports;

import com.fintechapp.fintech_api.banking.application.api.BankConnections.Connection;
import com.fintechapp.fintech_api.banking.application.api.BankConnections.SyncStatus;
import com.fintechapp.fintech_api.banking.domain.BankCredential;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConnectionStore {
  record ProtectedCredential(String value) {
    @Override
    public String toString() {
      return "[redacted]";
    }
  }

  record Attempt(UUID id, String owner, String state, String localId, boolean reserved) {}

  /** Reserves a digest of a single-use token and commits before external exchange. */
  Attempt reserve(String owner, String singleUseToken);

  Optional<Connection> find(String owner, String localId);

  List<Connection> list(String owner);

  Optional<SyncStatus> syncStatus(BankReference reference);

  BankCredential credential(String owner, String localId);

  Connection reactivate(String owner, String localId);

  SyncStatus requestSync(BankReference reference, boolean manual);

  String disconnect(String owner, String localId);

  ProtectedCredential protect(BankCredential credential);

  /** Registration, initial sync and attempt completion are one atomic operation. */
  Connection register(Attempt attempt, BankReference reference, ProtectedCredential credential);

  /** Idempotently records an ambiguous outcome; a committed registration wins over compensation. */
  boolean recordFailure(
      Attempt attempt,
      BankReference reference,
      ProtectedCredential credential,
      String supportReference,
      String failureType);
}
