package com.fintechapp.fintech_api.banking.application.api;

/** Joins the account deletion transaction; the caller owns the owner lock. */
public interface RemoveOwnerBankConnections {
  void enqueueRevocations(String owner);

  void removeConnections(String owner);
}
