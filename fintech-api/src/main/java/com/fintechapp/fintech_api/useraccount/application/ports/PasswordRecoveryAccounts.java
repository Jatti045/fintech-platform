package com.fintechapp.fintech_api.useraccount.application.ports;

import com.fintechapp.fintech_api.useraccount.domain.RecoveryChallenge;
import java.time.Instant;
import java.util.Optional;

/** Operations on an eligible account locked for the current recovery transaction. */
public interface PasswordRecoveryAccounts {
  Optional<LockedAccount> lockEligible(String normalizedEmail);

  interface LockedAccount {
    Optional<StoredChallenge> latestChallenge();

    void replaceChallenge(String codeHash, Instant expiresAt);

    void recordFailure(StoredChallenge challenge, RecoveryChallenge failed);

    void resetPasswordAndConsume(String passwordHash);
  }

  record StoredChallenge(String id, String codeHash, RecoveryChallenge state) {
    @Override
    public String toString() {
      return "StoredChallenge[redacted]";
    }
  }
}
