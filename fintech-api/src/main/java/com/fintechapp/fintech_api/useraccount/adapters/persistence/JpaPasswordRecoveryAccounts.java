package com.fintechapp.fintech_api.useraccount.adapters.persistence;

import com.fintechapp.fintech_api.model.AuthProvider;
import com.fintechapp.fintech_api.model.PasswordResetToken;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.repository.PasswordResetTokenRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.useraccount.application.ports.PasswordRecoveryAccounts;
import com.fintechapp.fintech_api.useraccount.domain.RecoveryChallenge;
import java.time.Instant;
import java.util.Optional;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaPasswordRecoveryAccounts implements PasswordRecoveryAccounts {
  private final UserRepository users;
  private final PasswordResetTokenRepository tokens;

  public JpaPasswordRecoveryAccounts(UserRepository users, PasswordResetTokenRepository tokens) {
    this.users = users;
    this.tokens = tokens;
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Optional<LockedAccount> lockEligible(String normalizedEmail) {
    return users
        .findByEmailForUpdate(normalizedEmail)
        .filter(user -> user.getAuthProvider() == AuthProvider.EMAIL)
        .map(RecoveryAccount::new);
  }

  private final class RecoveryAccount implements LockedAccount {
    private final User user;
    private PasswordResetToken latest;

    private RecoveryAccount(User user) {
      this.user = user;
    }

    @Override
    public Optional<StoredChallenge> latestChallenge() {
      latest = tokens.findFirstByUser_IdOrderByCreatedAtDesc(user.getId()).orElse(null);
      return Optional.ofNullable(latest)
          .map(token ->
              new StoredChallenge(
                  token.getId(),
                  token.getToken(),
                  new RecoveryChallenge(
                      token.getCreatedAt(), token.getExpiresAt(), token.getFailedAttempts())));
    }

    @Override
    public void replaceChallenge(String codeHash, Instant expiresAt) {
      tokens.deleteByUser_Id(user.getId());
      tokens.flush();
      PasswordResetToken token = new PasswordResetToken();
      token.setUser(user);
      token.setToken(codeHash);
      token.setExpiresAt(expiresAt);
      tokens.save(token);
      latest = null;
    }

    @Override
    public void recordFailure(StoredChallenge challenge, RecoveryChallenge failed) {
      if (latest == null || !latest.getId().equals(challenge.id())) {
        throw new IllegalStateException("Recovery challenge was not loaded by this account.");
      }
      latest.setFailedAttempts(failed.failedAttempts());
      latest.setExpiresAt(failed.expiresAt());
      tokens.save(latest);
    }

    @Override
    public void resetPasswordAndConsume(String passwordHash) {
      users.replacePasswordAndRevokeSessions(user.getId(), passwordHash);
      tokens.deleteByUser_Id(user.getId());
      latest = null;
    }
  }
}
