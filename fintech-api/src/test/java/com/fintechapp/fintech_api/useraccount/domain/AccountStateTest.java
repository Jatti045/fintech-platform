package com.fintechapp.fintech_api.useraccount.domain;

import static org.junit.jupiter.api.Assertions.*;

import com.fintechapp.fintech_api.model.AuthProvider;
import com.fintechapp.fintech_api.model.User;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

class AccountStateTest {
  @Test
  void newPasswordAccountStartsWithDefaultSettings() {
    User user = User.registerWithPassword("user@example.test", "Display Name", "stored-hash");

    assertEquals("user@example.test", user.getEmail());
    assertEquals("Display Name", user.getUsername());
    assertEquals(
        "stored-hash",
        org.springframework.test.util.ReflectionTestUtils.getField(user, "password"));
    assertEquals(AuthProvider.EMAIL, user.getAuthProvider());
    assertUnpersistedDefaults(user);
  }

  @Test
  void newGoogleAccountHasNoLocalPassword() {
    User user = User.registerWithGoogle("User@example.test", "Google Display Name");

    assertEquals("User@example.test", user.getEmail());
    assertEquals("Google Display Name", user.getUsername());
    assertEquals(AuthProvider.GOOGLE, user.getAuthProvider());
    assertNull(org.springframework.test.util.ReflectionTestUtils.getField(user, "password"));
    assertUnpersistedDefaults(user);
  }

  @ParameterizedTest
  @NullAndEmptySource
  @ValueSource(strings = {" ", "\t"})
  void bothFactoriesRejectMissingEmailAndDisplayName(String missing) {
    assertThrows(
        IllegalArgumentException.class,
        () -> User.registerWithPassword(missing, "Display Name", "stored-hash"));
    assertThrows(
        IllegalArgumentException.class,
        () -> User.registerWithPassword("user@example.test", missing, "stored-hash"));
    assertThrows(
        IllegalArgumentException.class, () -> User.registerWithGoogle(missing, "Display Name"));
    assertThrows(
        IllegalArgumentException.class,
        () -> User.registerWithGoogle("user@example.test", missing));
  }

  @ParameterizedTest
  @NullAndEmptySource
  @ValueSource(strings = {" ", "\t"})
  void passwordRegistrationRequiresAHash(String missing) {
    assertThrows(
        IllegalArgumentException.class,
        () -> User.registerWithPassword("user@example.test", "Display Name", missing));
  }

  private static void assertUnpersistedDefaults(User user) {
    assertNull(user.getId());
    assertNull(user.getCreatedAt());
    assertNull(user.getUpdatedAt());
    assertEquals(0, user.getSessionVersion());
    assertEquals(0, user.getUpdateVersion());
    assertEquals("USD", user.getCurrency());
    assertFalse(user.isSetupComplete());
    assertFalse(user.isAiProcessingEnabled());
    assertFalse(user.permitsInsights());
    assertNull(user.getAiConsentVersion());
    assertNull(user.getAiConsentUpdatedAt());
    assertNull(user.getProfilePic());
    assertNull(user.getProfilePicPublicId());
  }

  @Test
  void replacingAndRemovingTheImageUpdatesBothFields() {
    User user = User.registerWithPassword("user@example.test", "Display Name", "stored-hash");
    user.replaceProfileImage(new ProfileImage("https://example.test/image", "asset"));
    assertEquals("https://example.test/image", user.getProfilePic());
    assertEquals("asset", user.getProfilePicPublicId());

    user.removeProfileImage();
    assertNull(user.getProfilePic());
    assertNull(user.getProfilePicPublicId());
  }

  @Test
  void newManagedImagesRequireBothFields() {
    assertThrows(IllegalArgumentException.class, () -> new ProfileImage(" ", "asset"));
    assertThrows(
        IllegalArgumentException.class, () -> new ProfileImage("https://example.test/image", null));
  }

  @Test
  void permissionRequiresCurrentDisclosureAndWithdrawalRetainsReceiptVersion() {
    User user = User.registerWithPassword("user@example.test", "Display Name", "stored-hash");
    Instant grantedAt = Instant.parse("2026-12-05T12:00:00Z");
    Instant withdrawnAt = grantedAt.plusSeconds(1);
    user.grantInsightsConsent("1", grantedAt);
    assertTrue(user.permitsInsights());
    assertEquals(grantedAt, user.getAiConsentUpdatedAt());

    user.withdrawInsightsConsent(withdrawnAt);

    assertFalse(user.permitsInsights());
    assertEquals("1", user.getAiConsentVersion());
    assertEquals(withdrawnAt, user.getAiConsentUpdatedAt());
  }

  @Test
  void rejectedCurrencyDoesNotReplaceAnExistingCurrency() {
    User user = User.registerWithGoogle("user@example.test", "Display Name");
    user.changeBaseCurrency("XYZ");
    assertThrows(IllegalArgumentException.class, () -> user.changeBaseCurrency(""));
    assertThrows(IllegalArgumentException.class, () -> user.changeBaseCurrency("INVALID"));
    assertEquals("XYZ", user.getCurrency());
  }

  @Test
  void historicalDisclosureIsDeniedAndCannotBeGrantedAgain() {
    User user = User.registerWithGoogle("user@example.test", "Display Name");
    // Emulate a hydrated account with an old receipt. No product operation can create this now.
    org.springframework.test.util.ReflectionTestUtils.setField(user, "aiProcessingEnabled", true);
    org.springframework.test.util.ReflectionTestUtils.setField(user, "aiConsentVersion", "old");
    assertFalse(user.permitsInsights());
    assertThrows(
        IllegalArgumentException.class, () -> user.grantInsightsConsent("old", Instant.EPOCH));
    assertThrows(
        IllegalArgumentException.class, () -> user.grantInsightsConsent("", Instant.EPOCH));
    assertEquals("old", user.getAiConsentVersion());
  }
}
