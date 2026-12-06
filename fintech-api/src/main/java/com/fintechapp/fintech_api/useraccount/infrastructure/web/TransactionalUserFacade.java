package com.fintechapp.fintech_api.useraccount.infrastructure.web;

import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.dto.common.ApiMessageResponse;
import com.fintechapp.fintech_api.dto.user.ChangePasswordRequest;
import com.fintechapp.fintech_api.dto.user.UserDataResponse;
import com.fintechapp.fintech_api.dto.user.UserSummaryResponse;
import com.fintechapp.fintech_api.profilepicture.application.api.ProfilePictureUpload;
import com.fintechapp.fintech_api.profilepicture.application.api.UpdatedProfilePicture;
import com.fintechapp.fintech_api.useraccount.application.UserApplicationService;
import com.fintechapp.fintech_api.useraccount.application.UserApplicationService.Actor;
import com.fintechapp.fintech_api.useraccount.application.UserApplicationService.PasswordChange;
import com.fintechapp.fintech_api.useraccount.application.UserApplicationService.Rejected;
import com.fintechapp.fintech_api.useraccount.application.ports.UserAccounts;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Spring transaction and legacy response boundary for the user-account use cases. */
@Service
public class TransactionalUserFacade {
  private final UserApplicationService operations;

  public TransactionalUserFacade(UserApplicationService operations) {
    this.operations = operations;
  }

  public UserDataResponse getCurrentUser(AuthenticatedUser authenticatedUser) {
    var profile = execute(() -> operations.getCurrentUser(actor(authenticatedUser)));
    return new UserDataResponse(true, "Current user fetched successfully.", toUserSummary(profile));
  }

  @Transactional
  public ApiMessageResponse deleteAccount(String userId, AuthenticatedUser authenticatedUser) {
    return execute(() -> {
      operations.deleteAccount(userId, actor(authenticatedUser));
      return new ApiMessageResponse(
          true,
          "User account deleted. Any pending bank revocations will continue in the background.");
    });
  }

  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  public UpdatedProfilePicture uploadProfilePicture(
      String userId, ProfilePictureUpload file, AuthenticatedUser authenticatedUser) {
    return execute(() -> operations.uploadProfilePicture(userId, file, actor(authenticatedUser)));
  }

  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  public UserDataResponse deleteProfilePicture(String userId, AuthenticatedUser authenticatedUser) {
    var profile = execute(() -> operations.deleteProfilePicture(userId, actor(authenticatedUser)));
    return new UserDataResponse(true, "Profile picture deleted.", toUserSummary(profile));
  }

  @Transactional
  public ApiMessageResponse changePassword(
      AuthenticatedUser authenticatedUser, ChangePasswordRequest request) {
    return execute(() -> {
      PasswordChange change =
          request == null
              ? null
              : new PasswordChange(
                  request.currentPassword(), request.newPassword(), request.confirmPassword());
      operations.changePassword(actor(authenticatedUser), change);
      return new ApiMessageResponse(true, "Password changed successfully.");
    });
  }

  private static Actor actor(AuthenticatedUser user) {
    return user == null ? null : new Actor(user.userId(), user.sessionVersion());
  }

  private static <T> T execute(Supplier<T> action) {
    try {
      return action.get();
    } catch (Rejected failure) {
      throw switch (failure.failure()) {
        case NOT_FOUND -> new ResponseStatusException(HttpStatus.NOT_FOUND, failure.getMessage());
        case INVALID_INPUT ->
            new ResponseStatusException(HttpStatus.BAD_REQUEST, failure.getMessage());
        case UNAUTHENTICATED ->
            new ResponseStatusException(HttpStatus.UNAUTHORIZED, failure.getMessage());
        case FORBIDDEN -> new ResponseStatusException(HttpStatus.FORBIDDEN, failure.getMessage());
        case SESSION_REVOKED ->
            new com.fintechapp.fintech_api.security.TokenAuthenticationException(
                HttpStatus.UNAUTHORIZED, failure.getMessage());
      };
    }
  }

  private static UserSummaryResponse toUserSummary(UserAccounts.Profile user) {
    return new UserSummaryResponse(
        user.id(),
        user.username(),
        user.email(),
        user.profilePicture(),
        user.currency(),
        user.setupComplete(),
        user.expectedIncome(),
        user.actualIncome(),
        user.createdAt(),
        user.updatedAt());
  }
}
