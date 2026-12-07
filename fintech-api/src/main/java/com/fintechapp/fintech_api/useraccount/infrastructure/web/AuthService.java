package com.fintechapp.fintech_api.useraccount.infrastructure.web;

import com.fintechapp.fintech_api.dto.auth.*;
import com.fintechapp.fintech_api.dto.common.ApiMessageResponse;
import com.fintechapp.fintech_api.dto.user.UserDataResponse;
import com.fintechapp.fintech_api.service.PasswordRecoveryRateLimiter;
import com.fintechapp.fintech_api.service.PasswordRecoveryService;
import com.fintechapp.fintech_api.useraccount.adapters.identity.GoogleIdentityVerifier;
import com.fintechapp.fintech_api.useraccount.application.AccountAuthentication;
import com.fintechapp.fintech_api.useraccount.application.AccountAuthentication.Rejected;
import com.fintechapp.fintech_api.useraccount.application.AccountAuthentication.Session;
import com.fintechapp.fintech_api.useraccount.domain.EmailAddress;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
  private final AccountAuthentication authentication;
  private final GoogleIdentityVerifier google;
  private final PasswordRecoveryService passwordRecovery;
  private final PasswordRecoveryRateLimiter recoveryLimits;

  public AuthService(
      AccountAuthentication authentication,
      GoogleIdentityVerifier google,
      PasswordRecoveryService passwordRecovery,
      PasswordRecoveryRateLimiter recoveryLimits) {
    this.authentication = authentication;
    this.google = google;
    this.passwordRecovery = passwordRecovery;
    this.recoveryLimits = recoveryLimits;
  }

  @Transactional
  public GoogleAuthResponse googleAuth(GoogleAuthRequest request) throws Exception {
    if (request == null || !StringUtils.hasText(request.idToken())) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }
    var identity =
        google
            .verify(request.idToken())
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid ID token."));
    return new GoogleAuthResponse(
        true,
        "Login successful.",
        loginData(execute(() -> authentication.loginWithGoogle(identity))));
  }

  @Transactional
  public UserDataResponse signup(SignupRequest request) {
    if (request == null) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "All fields are required.");
    }
    var email = emailAddress(request.email());
    var profile =
        execute(() ->
            authentication.register(
                email, request.username(), request.password(), request.confirmPassword()));
    return new UserDataResponse(
        true, "User created successfully.", UserSummaryMapper.toResponse(profile));
  }

  @Transactional
  public LoginResponse login(LoginRequest request) {
    if (request == null) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email and password are required.");
    }
    var email = emailAddress(request.email());
    return new LoginResponse(
        true,
        "Login successful.",
        loginData(execute(() -> authentication.login(email, request.password()))));
  }

  public ApiMessageResponse forgotPassword(String rawEmail, String clientSource) {
    String email = emailAddress(rawEmail).value();
    if (recoveryLimits.allowRequest(email, clientSource)) {
      passwordRecovery.issueCode(email);
    }
    return PasswordRecoveryService.REQUEST_RESPONSE;
  }

  public ApiMessageResponse resetPassword(ResetPasswordRequest request, String clientSource) {
    if (request == null || !StringUtils.hasText(request.otp())) {
      throw PasswordRecoveryService.invalidCode();
    }
    String email = emailAddress(request.email()).value();
    recoveryLimits.checkVerification(email, clientSource);
    return passwordRecovery.verify(email, request);
  }

  private static EmailAddress emailAddress(String rawEmail) {
    try {
      return new EmailAddress(rawEmail);
    } catch (IllegalArgumentException invalid) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, invalid.getMessage());
    }
  }

  private static LoginData loginData(Session session) {
    return new LoginData(UserSummaryMapper.toResponse(session.profile()), session.token());
  }

  private static <T> T execute(Supplier<T> operation) {
    try {
      return operation.get();
    } catch (Rejected rejection) {
      HttpStatus status =
          switch (rejection.failure()) {
            case INVALID_INPUT -> HttpStatus.BAD_REQUEST;
            case GOOGLE_DENIED -> HttpStatus.UNAUTHORIZED;
            case CONFLICT -> HttpStatus.CONFLICT;
          };
      throw new ResponseStatusException(status, rejection.getMessage());
    }
  }
}
