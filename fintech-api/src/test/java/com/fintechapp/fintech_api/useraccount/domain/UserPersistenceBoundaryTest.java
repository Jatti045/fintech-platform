package com.fintechapp.fintech_api.useraccount.domain;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;
import org.junit.jupiter.api.Test;

class UserPersistenceBoundaryTest {
  @Test
  void storedProfileCanBeRemovedWithoutChangingCurrencyOrConsent() {
    Instant originalUpdate = Instant.parse("2026-12-01T00:00:00Z");
    var account =
        User.restore("owner", "legacy-url", null, "CAD", true, true, "legacy", originalUpdate);

    account.removeProfileImage();

    assertEquals("owner", account.id());
    assertNull(account.profileImageUrl());
    assertNull(account.profileImageAssetId());
    assertEquals("CAD", account.currency());
    assertTrue(account.setupComplete());
    assertTrue(account.insightsEnabled());
    assertFalse(account.permitsInsights());
    assertEquals(originalUpdate, account.consentUpdatedAt());
  }

  @Test
  void finalFailedAttemptExpiresChallengeImmediately() {
    Instant now = Instant.parse("2026-12-01T00:00:00Z");
    var challenge = new RecoveryChallenge(now.minusSeconds(60), now.plusSeconds(60), 4);

    assertFalse(challenge.isInResendCooldown(now));
    assertTrue(challenge.mayVerify(now));
    assertFalse(challenge.failedAt(now).mayVerify(now));
    assertEquals(now, challenge.failedAt(now).expiresAt());
  }
}
