package com.fintechapp.fintech_api.useraccount.domain;

import com.fintechapp.fintech_api.shared.domain.CurrencyCode;
import java.time.Instant;
import java.util.Objects;

/** Account behavior independent of the storage representation. */
public final class User {
  private final String id;
  private String profileImageUrl;
  private String profileImageAssetId;
  private String currency;
  private boolean setupComplete;
  private boolean insightsEnabled;
  private String disclosureVersion;
  private Instant consentUpdatedAt;

  private User(
      String id,
      String profileImageUrl,
      String profileImageAssetId,
      String currency,
      boolean setupComplete,
      boolean insightsEnabled,
      String disclosureVersion,
      Instant consentUpdatedAt) {
    this.id = id;
    this.profileImageUrl = profileImageUrl;
    this.profileImageAssetId = profileImageAssetId;
    this.currency = currency;
    this.setupComplete = setupComplete;
    this.insightsEnabled = insightsEnabled;
    this.disclosureVersion = disclosureVersion;
    this.consentUpdatedAt = consentUpdatedAt;
  }

  public static User restore(
      String id,
      String profileImageUrl,
      String profileImageAssetId,
      String currency,
      boolean setupComplete,
      boolean insightsEnabled,
      String disclosureVersion,
      Instant consentUpdatedAt) {
    return new User(
        id,
        profileImageUrl,
        profileImageAssetId,
        currency,
        setupComplete,
        insightsEnabled,
        disclosureVersion,
        consentUpdatedAt);
  }

  public static Registration passwordRegistration(
      String email, String username, String passwordHash) {
    return new Registration(
        new EmailAddress(email).value(),
        requireText(username, "Username"),
        requireText(passwordHash, "Password hash"));
  }

  public static Registration googleRegistration(String email, String username) {
    return new Registration(requireText(email, "Email"), requireText(username, "Username"), null);
  }

  private static String requireText(String value, String field) {
    if (value == null || value.isBlank()) {
      throw new IllegalArgumentException(field + " is required.");
    }
    return value;
  }

  public void replaceProfileImage(ProfileImage image) {
    profileImageUrl = image.url();
    profileImageAssetId = image.assetId();
  }

  public void removeProfileImage() {
    profileImageUrl = null;
    profileImageAssetId = null;
  }

  public void changeBaseCurrency(String requestedCurrency) {
    currency = new CurrencyCode(requestedCurrency).value();
  }

  public void completeSetup() {
    setupComplete = true;
  }

  public void grantInsightsConsent(String version, Instant updatedAt) {
    if (!InsightsDisclosure.isCurrent(version)) {
      throw new IllegalArgumentException("Please review the current AI privacy disclosure.");
    }
    consentUpdatedAt = Objects.requireNonNull(updatedAt);
    insightsEnabled = true;
    disclosureVersion = version;
  }

  public void withdrawInsightsConsent(Instant updatedAt) {
    consentUpdatedAt = Objects.requireNonNull(updatedAt);
    insightsEnabled = false;
  }

  public boolean permitsInsights() {
    return insightsEnabled && InsightsDisclosure.isCurrent(disclosureVersion);
  }

  public String id() {
    return id;
  }

  public String profileImageUrl() {
    return profileImageUrl;
  }

  public String profileImageAssetId() {
    return profileImageAssetId;
  }

  public String currency() {
    return currency;
  }

  public boolean setupComplete() {
    return setupComplete;
  }

  public boolean insightsEnabled() {
    return insightsEnabled;
  }

  public String disclosureVersion() {
    return disclosureVersion;
  }

  public Instant consentUpdatedAt() {
    return consentUpdatedAt;
  }

  public record Registration(String email, String username, String passwordHash) {
    @Override
    public String toString() {
      return "Registration[redacted]";
    }
  }
}
