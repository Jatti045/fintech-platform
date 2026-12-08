package com.fintechapp.fintech_api.model;

import com.fintechapp.fintech_api.useraccount.domain.ProfileImage;
import jakarta.persistence.*;
import java.time.Instant;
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
    var registration =
        com.fintechapp.fintech_api.useraccount.domain.User.passwordRegistration(
            email, username, passwordHash);
    return new User(
        registration.email(),
        registration.username(),
        AuthProvider.EMAIL,
        registration.passwordHash());
  }

  public static User registerWithGoogle(String email, String username) {
    var registration =
        com.fintechapp.fintech_api.useraccount.domain.User.googleRegistration(email, username);
    return new User(registration.email(), registration.username(), AuthProvider.GOOGLE, null);
  }

  private User(String email, String username, AuthProvider provider, String passwordHash) {
    this.email = email;
    this.username = username;
    this.authProvider = provider;
    this.password = passwordHash;
  }

  public void replaceProfileImage(ProfileImage image) {
    var account = toDomain();
    account.replaceProfileImage(image);
    applyProfileImage(account);
  }

  public void removeProfileImage() {
    var account = toDomain();
    account.removeProfileImage();
    applyProfileImage(account);
  }

  /** The caller checks financial eligibility while holding the account lock. */
  public void changeBaseCurrency(String currency) {
    var account = toDomain();
    account.changeBaseCurrency(currency);
    this.currency = account.currency();
  }

  public void completeSetup() {
    var account = toDomain();
    account.completeSetup();
    setupComplete = account.setupComplete();
  }

  public void grantInsightsConsent(String disclosureVersion, Instant updatedAt) {
    var account = toDomain();
    account.grantInsightsConsent(disclosureVersion, updatedAt);
    applyConsent(account);
  }

  public void withdrawInsightsConsent(Instant updatedAt) {
    var account = toDomain();
    account.withdrawInsightsConsent(updatedAt);
    applyConsent(account);
  }

  public boolean permitsInsights() {
    return toDomain().permitsInsights();
  }

  private com.fintechapp.fintech_api.useraccount.domain.User toDomain() {
    return com.fintechapp.fintech_api.useraccount.domain.User.restore(
        id,
        profilePic,
        profilePicPublicId,
        currency,
        setupComplete,
        aiProcessingEnabled,
        aiConsentVersion,
        aiConsentUpdatedAt);
  }

  private void applyProfileImage(com.fintechapp.fintech_api.useraccount.domain.User account) {
    profilePic = account.profileImageUrl();
    profilePicPublicId = account.profileImageAssetId();
  }

  private void applyConsent(com.fintechapp.fintech_api.useraccount.domain.User account) {
    aiProcessingEnabled = account.insightsEnabled();
    aiConsentVersion = account.disclosureVersion();
    aiConsentUpdatedAt = account.consentUpdatedAt();
  }
}
