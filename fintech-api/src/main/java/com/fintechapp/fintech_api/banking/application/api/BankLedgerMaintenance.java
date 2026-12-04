package com.fintechapp.fintech_api.banking.application.api;

/** Shares the owner lock and transfer repair used by imported and manually edited rows. */
public interface BankLedgerMaintenance {
  void lockUser(String owner);

  void reconcile(String owner);

  void reconcileHistory(String owner);
}
