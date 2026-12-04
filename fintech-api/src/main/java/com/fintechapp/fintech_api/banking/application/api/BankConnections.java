package com.fintechapp.fintech_api.banking.application.api;

import com.fintechapp.fintech_api.banking.domain.BankLinkSession;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import java.time.Instant;
import java.util.List;

public interface BankConnections {
  boolean canConnect(String owner);

  BankLinkSession startLink(String owner);

  Connection connect(String owner, String token);

  List<Connection> list(String owner);

  BankLinkSession startRepair(String owner, String localId);

  Connection completeRepair(String owner, String localId);

  SyncRequest requestSync(String owner, String localId);

  String disconnect(String owner, String localId);

  record Connection(
      String id,
      BankReference reference,
      String institutionName,
      Instant createdAt,
      String status,
      boolean syncError,
      Instant lastSyncedAt,
      Instant reauthRequestedAt,
      SyncStatus sync) {}

  record SyncStatus(String status, Integer attemptCount, Instant nextAttemptAt) {}

  record SyncRequest(BankReference reference, SyncStatus sync) {}
}
