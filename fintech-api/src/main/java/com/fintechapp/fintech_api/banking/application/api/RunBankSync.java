package com.fintechapp.fintech_api.banking.application.api;

/** Executes one claimed, leased sync job synchronously. */
public interface RunBankSync {
  void syncItem(String reference, Runnable heartbeat);
}
