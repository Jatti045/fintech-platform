package com.fintechapp.fintech_api.useraccount.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fintechapp.fintech_api.useraccount.application.AccountAuthentication.Failure;
import com.fintechapp.fintech_api.useraccount.application.AccountAuthentication.GoogleIdentity;
import com.fintechapp.fintech_api.useraccount.application.AccountAuthentication.Rejected;
import com.fintechapp.fintech_api.useraccount.application.ports.AuthenticationAccounts;
import com.fintechapp.fintech_api.useraccount.application.ports.AuthenticationAccounts.Account;
import com.fintechapp.fintech_api.useraccount.application.ports.AuthenticationAccounts.DuplicateEmail;
import com.fintechapp.fintech_api.useraccount.application.ports.SessionTokenIssuer;
import com.fintechapp.fintech_api.useraccount.application.ports.UserPasswordHashes;
import com.fintechapp.fintech_api.useraccount.domain.EmailAddress;
import com.fintechapp.fintech_api.useraccount.domain.NewPasswordPolicy;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class AccountAuthenticationTest {
  private static final EmailAddress EMAIL = new EmailAddress("  OWNER@EXAMPLE.TEST ");
  private static final GoogleIdentity GOOGLE =
      new GoogleIdentity("subject", EMAIL.value(), "Owner");
  private final AuthenticationAccounts accounts = mock(AuthenticationAccounts.class);
  private final UserPasswordHashes passwords = mock(UserPasswordHashes.class);
  private final SessionTokenIssuer sessions = mock(SessionTokenIssuer.class);
  private final AccountAuthentication auth =
      new AccountAuthentication(accounts, passwords, sessions);

  @Test
  void losingPasswordInsertKeepsDuplicateResponse() {
    when(passwords.encode("password")).thenReturn("hash");
    when(accounts.registerWithPassword(EMAIL, "Owner", "hash")).thenThrow(new DuplicateEmail());
    var failure =
        assertThrows(Rejected.class, () -> auth.register(EMAIL, "Owner", "password", "password"));
    assertEquals("User already exists.", failure.getMessage());
    verifyNoInteractions(sessions);
  }

  @Test
  void rejectsNewPasswordsOverTheUtf8LimitWithoutHashingOrWriting() {
    String overLimit = "é".repeat(37);
    assertTrue(NewPasswordPolicy.accepts("é".repeat(36)));
    assertEquals(
        NewPasswordPolicy.LENGTH_MESSAGE,
        assertThrows(Rejected.class, () -> auth.register(EMAIL, "Owner", overLimit, overLimit))
            .getMessage());
    verifyNoInteractions(accounts, passwords, sessions);
  }

  @Test
  void localLoginUsesCanonicalIdentityAndMintsUsingLockedGeneration() {
    assertEquals("owner@example.test", EMAIL.value());
    when(accounts.lockByEmail(EMAIL.value())).thenReturn(Optional.of(account(false)));
    when(accounts.passwordHash("owner")).thenReturn("hash");
    when(passwords.matches("password", "hash")).thenReturn(true);
    when(sessions.issue("owner", EMAIL.value(), 4)).thenReturn("session");

    assertEquals("session", auth.login(EMAIL, "password").token());

    var order = inOrder(accounts, passwords, sessions);
    order.verify(accounts).lockByEmail(EMAIL.value());
    order.verify(accounts).passwordHash("owner");
    order.verify(passwords).matches("password", "hash");
    order.verify(sessions).issue("owner", EMAIL.value(), 4);
  }

  @Test
  void googleCannotEnterAnExistingPasswordAccount() {
    when(accounts.lockByEmail(EMAIL.value())).thenReturn(Optional.of(account(false)));
    assertEquals(
        Failure.GOOGLE_DENIED,
        assertThrows(Rejected.class, () -> auth.loginWithGoogle(GOOGLE)).failure());
    verifyNoInteractions(sessions);
  }

  @Test
  void losingGoogleInsertRequiresRetryWithoutIssuingOrReadingACompetingAccount() {
    when(accounts.registerWithGoogle(EMAIL.value(), "Owner")).thenThrow(new DuplicateEmail());
    assertEquals(
        Failure.CONFLICT,
        assertThrows(Rejected.class, () -> auth.loginWithGoogle(GOOGLE)).failure());
    verify(accounts).lockByEmail(EMAIL.value());
    verify(accounts).registerWithGoogle(EMAIL.value(), "Owner");
    verifyNoMoreInteractions(accounts);
    verifyNoInteractions(sessions);
  }

  @Test
  void newGoogleAccountRequiresANameButReturningGoogleAccountDoesNot() {
    var nameless = new GoogleIdentity("subject", EMAIL.value(), null);
    assertEquals(
        "Google account name is required.",
        assertThrows(Rejected.class, () -> auth.loginWithGoogle(nameless)).getMessage());
    verifyNoInteractions(sessions);
    when(accounts.lockByEmail(EMAIL.value())).thenReturn(Optional.of(account(true)));
    when(sessions.issue("owner", EMAIL.value(), 4)).thenReturn("session");
    assertEquals("session", auth.loginWithGoogle(nameless).token());
  }

  private static Account account(boolean google) {
    return new Account("owner", EMAIL.value(), 4, google);
  }
}
