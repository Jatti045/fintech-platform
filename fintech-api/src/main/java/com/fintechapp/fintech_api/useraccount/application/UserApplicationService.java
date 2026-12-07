package com.fintechapp.fintech_api.useraccount.application;

import com.fintechapp.fintech_api.profilepicture.application.api.ProfileImageStorage;
import com.fintechapp.fintech_api.profilepicture.application.api.ProfilePicturePolicy;
import com.fintechapp.fintech_api.profilepicture.application.api.ProfilePictureUpload;
import com.fintechapp.fintech_api.profilepicture.application.api.UpdatedProfilePicture;
import com.fintechapp.fintech_api.useraccount.application.ports.AccountDeletion;
import com.fintechapp.fintech_api.useraccount.application.ports.UserAccounts;
import com.fintechapp.fintech_api.useraccount.application.ports.UserFinancialViews;
import com.fintechapp.fintech_api.useraccount.application.ports.UserPasswordHashes;
import com.fintechapp.fintech_api.useraccount.application.ports.UserProfileImages;
import com.fintechapp.fintech_api.useraccount.domain.NewPasswordPolicy;

public final class UserApplicationService {
  private static final System.Logger logger =
      System.getLogger(UserApplicationService.class.getName());

  private final UserAccounts accounts;
  private final AccountDeletion deletion;
  private final UserPasswordHashes passwordHashes;
  private final ProfileImageStorage imageStorage;
  private final UserProfileImages profileImages;
  private final UserFinancialViews financialViews;

  public UserApplicationService(
      UserAccounts accounts,
      AccountDeletion deletion,
      UserPasswordHashes passwordHashes,
      ProfileImageStorage imageStorage,
      UserProfileImages profileImages,
      UserFinancialViews financialViews) {
    this.accounts = accounts;
    this.deletion = deletion;
    this.passwordHashes = passwordHashes;
    this.imageStorage = imageStorage;
    this.profileImages = profileImages;
    this.financialViews = financialViews;
  }

  public UserAccounts.Profile getCurrentUser(Actor authenticatedUser) {
    return accounts
        .findProfile(requireOwner(authenticatedUser))
        .orElseThrow(() -> new Rejected(Failure.NOT_FOUND, "User not found."));
  }

  public void deleteAccount(String userId, Actor authenticatedUser) {
    requireSameUser(userId, authenticatedUser);
    var account =
        deletion.lock(userId).orElseThrow(() -> new Rejected(Failure.NOT_FOUND, "User not found."));
    account.enqueueRemoteCleanup();
    account.removeOwnedData();
    account.removeAccount();
    financialViews.invalidateAfterCommit(userId);
  }

  public UpdatedProfilePicture uploadProfilePicture(
      String userId, ProfilePictureUpload file, Actor authenticatedUser) {
    requireSameUser(userId, authenticatedUser);
    ProfilePicturePolicy.validationError(file)
        .ifPresent(message -> {
          throw new Rejected(Failure.INVALID_INPUT, message);
        });
    if (!profileImages.ownerExists(userId)) {
      throw new Rejected(Failure.NOT_FOUND, "User not found.");
    }

    var uploaded = imageStorage.uploadProfileImage(file, userId);
    try {
      // Reload and lock after upload; no pre-upload User snapshot is written back.
      return profileImages.attach(userId, uploaded.url(), uploaded.publicId());
    } catch (RuntimeException failure) {
      try {
        profileImages.scheduleUnattachedCleanup(uploaded.publicId());
      } catch (RuntimeException cleanupFailure) {
        failure.addSuppressed(cleanupFailure);
        logger.log(
            System.Logger.Level.ERROR,
            "Could not persist cleanup for a failed profile image attachment");
      }
      throw failure;
    }
  }

  public UserAccounts.Profile deleteProfilePicture(String userId, Actor authenticatedUser) {
    requireSameUser(userId, authenticatedUser);
    return profileImages.remove(userId);
  }

  public void changePassword(Actor authenticatedUser, PasswordChange request) {
    // Serialize with recovery and login; recheck a token admitted before another
    // password change.
    String ownerId = requireOwner(authenticatedUser);
    var credentials =
        accounts
            .lockCredentials(ownerId)
            .orElseThrow(() -> new Rejected(Failure.NOT_FOUND, "User not found."));
    if (authenticatedUser.sessionVersion() != credentials.sessionVersion()) {
      throw new Rejected(
          Failure.SESSION_REVOKED, "Session has been revoked. Please sign in again.");
    }

    if (request == null
        || !hasText(request.currentPassword())
        || !hasText(request.newPassword())
        || !hasText(request.confirmPassword())) {
      throw new Rejected(Failure.INVALID_INPUT, "All password fields are required.");
    }

    if (!request.newPassword().equals(request.confirmPassword())) {
      throw new Rejected(Failure.INVALID_INPUT, "New passwords do not match.");
    }

    if (!NewPasswordPolicy.accepts(request.newPassword())) {
      throw new Rejected(Failure.INVALID_INPUT, NewPasswordPolicy.LENGTH_MESSAGE);
    }

    if (!passwordHashes.matches(request.currentPassword(), credentials.passwordHash())) {
      throw new Rejected(Failure.INVALID_INPUT, "Current password is incorrect.");
    }

    accounts.changePasswordAndRevokeSessions(ownerId, passwordHashes.encode(request.newPassword()));
  }

  private String requireOwner(Actor authenticatedUser) {
    if (authenticatedUser == null || !hasText(authenticatedUser.userId())) {
      throw new Rejected(Failure.UNAUTHENTICATED, "Unauthorized");
    }
    return authenticatedUser.userId();
  }

  private void requireSameUser(String userId, Actor authenticatedUser) {
    if (!requireOwner(authenticatedUser).equals(userId)) {
      throw new Rejected(Failure.FORBIDDEN, "Forbidden");
    }
  }

  private static boolean hasText(String value) {
    return value != null && !value.isBlank();
  }

  public record Actor(String userId, long sessionVersion) {}

  public record PasswordChange(String currentPassword, String newPassword, String confirmPassword) {
    @Override
    public String toString() {
      return "PasswordChange[redacted]";
    }
  }

  public enum Failure {
    NOT_FOUND,
    INVALID_INPUT,
    UNAUTHENTICATED,
    FORBIDDEN,
    SESSION_REVOKED
  }

  public static final class Rejected extends RuntimeException {
    private final Failure failure;

    public Rejected(Failure failure, String message) {
      super(message);
      this.failure = failure;
    }

    public Failure failure() {
      return failure;
    }
  }
}
