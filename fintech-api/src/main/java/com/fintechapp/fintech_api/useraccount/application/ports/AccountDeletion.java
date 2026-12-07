package com.fintechapp.fintech_api.useraccount.application.ports;

import java.util.Optional;

/** Local deletion operations. The locked account is usable only in the caller's transaction. */
public interface AccountDeletion {
  Optional<LockedAccount> lock(String ownerId);

  interface LockedAccount {
    void enqueueRemoteCleanup();

    void removeOwnedData();

    void removeAccount();
  }
}
