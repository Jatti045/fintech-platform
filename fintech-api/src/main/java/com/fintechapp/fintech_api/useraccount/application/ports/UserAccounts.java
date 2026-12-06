package com.fintechapp.fintech_api.useraccount.application.ports;

import java.time.Instant;
import java.util.Optional;

/** Local account operations. Mutations and credential locks join the caller's transaction. */
public interface UserAccounts {
  Optional<Profile> findProfile(String ownerId);

  /** Locks the account and persists deletion and cleanup intent together. */
  boolean deleteAccount(String ownerId);

  Optional<Credentials> lockCredentials(String ownerId);

  void changePasswordAndRevokeSessions(String ownerId, String passwordHash);

  record Credentials(long sessionVersion, String passwordHash) {
    @Override
    public String toString() {
      return "Credentials[redacted]";
    }
  }

  record Profile(
      String id,
      String username,
      String email,
      String profilePicture,
      String currency,
      boolean setupComplete,
      double expectedIncome,
      double actualIncome,
      Instant createdAt,
      Instant updatedAt) {}
}
