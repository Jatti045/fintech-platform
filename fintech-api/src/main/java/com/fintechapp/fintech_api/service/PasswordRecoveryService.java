package com.fintechapp.fintech_api.service;

import com.fintechapp.fintech_api.dto.auth.ResetPasswordRequest;
import com.fintechapp.fintech_api.dto.common.ApiMessageResponse;
import com.fintechapp.fintech_api.useraccount.application.ports.PasswordRecoveryAccounts;
import com.fintechapp.fintech_api.useraccount.domain.NewPasswordPolicy;
import com.fintechapp.fintech_api.useraccount.domain.RecoveryChallenge;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

/** Challenge state is serialized on the account row, including first issuance. */
@Service
public class PasswordRecoveryService {
  public static final int MAX_FAILED_ATTEMPTS = RecoveryChallenge.MAX_FAILED_ATTEMPTS;
  public static final int RESEND_COOLDOWN_SECONDS = RecoveryChallenge.RESEND_COOLDOWN_SECONDS;
  public static final ApiMessageResponse REQUEST_RESPONSE =
      new ApiMessageResponse(
          true, "If an eligible account exists, a reset code will be sent to its email.");
  private static final Logger logger = LoggerFactory.getLogger(PasswordRecoveryService.class);
  private static final SecureRandom RANDOM = new SecureRandom();
  private final PasswordRecoveryAccounts accounts;
  private final PasswordEncoder encoder;
  private final EmailService email;
  private final TaskExecutor emailExecutor;
  private final String dummyHash;

  public PasswordRecoveryService(
      PasswordRecoveryAccounts accounts,
      PasswordEncoder encoder,
      EmailService email,
      @Qualifier("recoveryEmailExecutor") TaskExecutor emailExecutor) {
    this.accounts = accounts;
    this.encoder = encoder;
    this.email = email;
    this.emailExecutor = emailExecutor;
    this.dummyHash = encoder.encode("unavailable-recovery-challenge");
  }

  @Transactional
  public void issueCode(String normalizedEmail) {
    // Equal hashing work for eligible, absent, and provider-only accounts.
    String otp = String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
    String hash = encoder.encode(otp);
    var account = accounts.lockEligible(normalizedEmail).orElse(null);
    if (account == null) return;
    var previous = account.latestChallenge().orElse(null);
    if (previous != null && previous.state().isInResendCooldown(Instant.now())) return;
    account.replaceChallenge(hash, Instant.now().plusSeconds(900));
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCommit() {
            try {
              emailExecutor.execute(() ->
                  email.sendEmail(
                      normalizedEmail,
                      "Password reset code",
                      "Your password reset code is: " + otp + ". It expires in 15 minutes."));
            } catch (TaskRejectedException exception) {
              // Never disclose account eligibility through queue pressure.
              logger.warn("Recovery email queue is full");
            }
          }
        });
  }

  // Client errors MUST commit attempt increments; unexpected failures roll back.
  @Transactional(noRollbackFor = ResponseStatusException.class)
  public ApiMessageResponse verify(String normalizedEmail, ResetPasswordRequest request) {
    var account = accounts.lockEligible(normalizedEmail).orElse(null);
    var token = account == null ? null : account.latestChallenge().orElse(null);
    boolean usable = token != null && token.state().mayVerify(Instant.now());
    boolean matches = encoder.matches(request.otp(), usable ? token.codeHash() : dummyHash);
    if (!usable) throw invalidCode();
    if (!matches) {
      account.recordFailure(token, token.state().failedAt(Instant.now()));
      throw invalidCode();
    }
    if (request.isVerifyOnly()) return new ApiMessageResponse(true, "Code verified.");
    if (!StringUtils.hasText(request.newPassword())
        || !StringUtils.hasText(request.confirmPassword())) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New passwords are required.");
    }
    if (!NewPasswordPolicy.accepts(request.newPassword())) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, NewPasswordPolicy.LENGTH_MESSAGE);
    }
    if (!request.newPassword().equals(request.confirmPassword())) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Passwords do not match.");
    }
    account.resetPasswordAndConsume(encoder.encode(request.newPassword()));
    return new ApiMessageResponse(true, "Password reset successful.");
  }

  public static ResponseStatusException invalidCode() {
    return new ResponseStatusException(
        HttpStatus.BAD_REQUEST, "Invalid or expired reset code. Please request a new code.");
  }
}
