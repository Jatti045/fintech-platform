package com.fintechapp.fintech_api.banking.application;

import com.fintechapp.fintech_api.banking.application.api.HandleBankEvent;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionHealthStore;
import com.fintechapp.fintech_api.banking.application.ports.SyncJobs;
import com.fintechapp.fintech_api.banking.domain.BankReference;

public final class ApplyBankEvent implements HandleBankEvent {
  private final ConnectionHealthStore connections;
  private final SyncJobs jobs;

  public ApplyBankEvent(ConnectionHealthStore connections, SyncJobs jobs) {
    this.connections = connections;
    this.jobs = jobs;
  }

  @Override
  public void handle(BankReference connection, Event event) {
    switch (event) {
      case TRANSACTIONS_AVAILABLE -> jobs.requestSync(connection.value(), false);
      case REAUTHORIZATION_REQUIRED -> {
        if (connections.markExpired(connection)) jobs.markActionRequired(connection.value());
      }
      case REAUTHORIZATION_COMPLETED -> {
        if (connections.markRepaired(connection)) jobs.requestSync(connection.value(), false);
      }
      case PERMISSION_REVOKED -> connections.removeRevoked(connection);
    }
  }
}
