package com.fintechapp.fintech_api.useraccount.domain;

import java.time.Instant;

/** Timing and attempt rules for password recovery. */
public record RecoveryChallenge(Instant createdAt, Instant expiresAt, int failedAttempts) {
  public static final int MAX_FAILED_ATTEMPTS = 5;
  public static final int RESEND_COOLDOWN_SECONDS = 60;

  public boolean isInResendCooldown(Instant now) {
    return createdAt.plusSeconds(RESEND_COOLDOWN_SECONDS).isAfter(now);
  }

  public boolean mayVerify(Instant now) {
    return expiresAt.isAfter(now) && failedAttempts < MAX_FAILED_ATTEMPTS;
  }

  public RecoveryChallenge failedAt(Instant now) {
    int attempts = failedAttempts + 1;
    return new RecoveryChallenge(
        createdAt, attempts >= MAX_FAILED_ATTEMPTS ? now : expiresAt, attempts);
  }
}
