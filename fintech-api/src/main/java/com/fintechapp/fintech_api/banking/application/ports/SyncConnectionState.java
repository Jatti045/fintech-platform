package com.fintechapp.fintech_api.banking.application.ports;

import java.util.Optional;

/** Operational connection state used by the leased sync driver. */
public interface SyncConnectionState {
  Optional<String> ownerOf(String reference);

  boolean recordSyncError(String reference, String leaseToken, boolean error);
}
