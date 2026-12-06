package com.fintechapp.fintech_api.useraccount.application.ports;

public interface UserFinancialViews {
  /** Invalidates owner-scoped projections after the current account write commits. */
  void invalidateAfterCommit(String ownerId);
}
