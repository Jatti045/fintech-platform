package com.fintechapp.fintech_api.useraccount.application;

import com.fintechapp.fintech_api.useraccount.application.ports.AuthenticationAccounts;
import com.fintechapp.fintech_api.useraccount.application.ports.AuthenticationAccounts.Account;
import com.fintechapp.fintech_api.useraccount.application.ports.AuthenticationAccounts.DuplicateEmail;
import com.fintechapp.fintech_api.useraccount.application.ports.SessionTokenIssuer;
import com.fintechapp.fintech_api.useraccount.application.ports.UserAccounts.Profile;
import com.fintechapp.fintech_api.useraccount.application.ports.UserPasswordHashes;
import com.fintechapp.fintech_api.useraccount.domain.EmailAddress;
import com.fintechapp.fintech_api.useraccount.domain.NewPasswordPolicy;

/** Registration and session issuance run inside the caller's account transaction. */
public final class AccountAuthentication {
  private final AuthenticationAccounts accounts;
  private final UserPasswordHashes passwords;
  private final SessionTokenIssuer sessions;

  public AccountAuthentication(
      AuthenticationAccounts accounts, UserPasswordHashes passwords, SessionTokenIssuer sessions) {
    this.accounts = accounts;
    this.passwords = passwords;
    this.sessions = sessions;
  }

  public Profile register(
      EmailAddress email, String username, String password, String confirmation) {
    if (!hasText(username) || !hasText(password)) {
      throw badInput("All fields are required.");
    }
    if (!password.equals(confirmation)) {
      throw badInput("Passwords do not match.");
    }
    if (!NewPasswordPolicy.accepts(password)) {
      throw badInput(NewPasswordPolicy.LENGTH_MESSAGE);
    }
    if (accounts.emailExists(email)) {
      throw badInput("User already exists.");
    }
    Account account;
    try {
      account = accounts.registerWithPassword(email, username.trim(), passwords.encode(password));
    } catch (DuplicateEmail conflict) {
      throw badInput("User already exists.");
    }
    return accounts.profile(account.id());
  }

  public Session login(EmailAddress email, String password) {
    if (!hasText(password)) {
      throw badInput("Email and password are required.");
    }
    var account = accounts.lockByEmail(email.value()).orElse(null);
    if (account == null
        || account.googleAccount()
        || !passwords.matches(password, accounts.passwordHash(account.id()))) {
      throw badInput("Invalid email or password.");
    }
    return issue(account);
  }

  public Session loginWithGoogle(GoogleIdentity identity) {
    // Legacy Google-only accounts predate subject binding. Do not use this path for linking.
    var account = accounts.lockByEmail(identity.email()).orElse(null);
    if (account != null) {
      if (!account.googleAccount()) {
        throw new Rejected(Failure.GOOGLE_DENIED, "Unable to sign in with Google.");
      }
      return issue(account);
    }
    if (!hasText(identity.displayName())) {
      throw badInput("Google account name is required.");
    }
    try {
      return issue(accounts.registerWithGoogle(identity.email(), identity.displayName()));
    } catch (DuplicateEmail conflict) {
      // Roll back the failed insert. Never resolve a competing row inside this transaction.
      throw new Rejected(Failure.CONFLICT, "Could not complete Google sign-in. Please try again.");
    }
  }

  private Session issue(Account account) {
    String token = sessions.issue(account.id(), account.email(), account.sessionVersion());
    return new Session(accounts.profile(account.id()), token);
  }

  private static boolean hasText(String value) {
    return value != null && !value.isBlank();
  }

  private static Rejected badInput(String message) {
    return new Rejected(Failure.INVALID_INPUT, message);
  }

  public record GoogleIdentity(String subject, String email, String displayName) {
    public GoogleIdentity {
      if (!hasText(subject) || !hasText(email)) {
        throw new IllegalArgumentException("Google identity is incomplete.");
      }
    }
  }

  public record Session(Profile profile, String token) {
    @Override
    public String toString() {
      return "Session[redacted]";
    }
  }

  public enum Failure {
    INVALID_INPUT,
    GOOGLE_DENIED,
    CONFLICT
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
