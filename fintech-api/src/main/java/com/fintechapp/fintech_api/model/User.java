package com.fintechapp.fintech_api.model;

import com.fintechapp.fintech_api.shared.domain.CurrencyCode;
import com.fintechapp.fintech_api.useraccount.domain.EmailAddress;
import com.fintechapp.fintech_api.useraccount.domain.InsightsDisclosure;
import com.fintechapp.fintech_api.useraccount.domain.ProfileImage;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.Objects;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.UuidGenerator;

@Entity
@Table(name = "users")
@org.hibernate.annotations.DynamicUpdate
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class User {

  @Id
  @GeneratedValue
  @UuidGenerator
  @Column(nullable = false, updatable = false, length = 36)
  private String id;

  // All entity updates, including detached merges, must match the row they read.
  @Version
  @org.hibernate.annotations.ColumnDefault("0")
  @Column(name = "update_version", nullable = false)
  private long updateVersion;

  @Column(nullable = false, unique = true)
  private String email;

  // Security fields are updated only by the atomic credential update below the repository layer.
  // Ordinary profile/entity saves must never restore a stale password or session version.
  @Column(nullable = true, updatable = false)
  @Getter(AccessLevel.NONE)
  private String password;

  @org.hibernate.annotations.ColumnDefault("0")
  @Column(name = "session_version", nullable = false, updatable = false)
  private long sessionVersion;

  @Column(name = "auth_provider", nullable = false)
  @Enumerated(EnumType.STRING)
  private AuthProvider authProvider;

  @Column(nullable = false)
  private String username;

  @Column(name = "profile_pic")
  private String profilePic;

  @Column(name = "profile_pic_public_id")
  private String profilePicPublicId;

  @Column(nullable = false)
  private String currency = "USD";

  @Column(name = "setup_complete", nullable = false)
  private boolean setupComplete;

  @Column(name = "ai_processing_enabled", nullable = false)
  private boolean aiProcessingEnabled;

  @Column(name = "ai_consent_version", length = 16)
  private String aiConsentVersion;

  @Column(name = "ai_consent_updated_at")
  private Instant aiConsentUpdatedAt;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  public static User registerWithPassword(String email, String username, String passwordHash) {
    return new User(
        new EmailAddress(email).value(),
        username,
        AuthProvider.EMAIL,
        requireText(passwordHash, "Password hash"));
  }

  public static User registerWithGoogle(String email, String username) {
    return new User(email, username, AuthProvider.GOOGLE, null);
  }

  private User(String email, String username, AuthProvider provider, String passwordHash) {
    this.email = requireText(email, "Email");
    this.username = requireText(username, "Username");
    this.authProvider = provider;
    this.password = passwordHash;
  }

  private static String requireText(String value, String field) {
    if (value == null || value.isBlank()) {
      throw new IllegalArgumentException(field + " is required.");
    }
    return value;
  }

  public void replaceProfileImage(ProfileImage image) {
    profilePic = image.url();
    profilePicPublicId = image.assetId();
  }

  public void removeProfileImage() {
    profilePic = null;
    profilePicPublicId = null;
  }

  /** The caller checks financial eligibility while holding the account lock. */
  public void changeBaseCurrency(String currency) {
    this.currency = new CurrencyCode(currency).value();
  }

  public void completeSetup() {
    setupComplete = true;
  }

  public void grantInsightsConsent(String disclosureVersion, Instant updatedAt) {
    if (!InsightsDisclosure.isCurrent(disclosureVersion)) {
      throw new IllegalArgumentException("Please review the current AI privacy disclosure.");
    }
    Objects.requireNonNull(updatedAt);
    aiProcessingEnabled = true;
    aiConsentVersion = disclosureVersion;
    aiConsentUpdatedAt = updatedAt;
  }

  public void withdrawInsightsConsent(Instant updatedAt) {
    Objects.requireNonNull(updatedAt);
    aiProcessingEnabled = false;
    aiConsentUpdatedAt = updatedAt;
  }

  public boolean permitsInsights() {
    return aiProcessingEnabled && InsightsDisclosure.isCurrent(aiConsentVersion);
  }
}
