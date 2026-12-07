package com.fintechapp.fintech_api.useraccount.adapters.persistence;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.useraccount.application.ports.AuthenticationAccounts.DuplicateEmail;
import com.fintechapp.fintech_api.useraccount.domain.EmailAddress;
import com.fintechapp.fintech_api.useraccount.infrastructure.persistence.AccountSummaryReader;
import java.sql.SQLException;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

class JpaAuthenticationAccountsTest {
  private final UserRepository users = mock(UserRepository.class);
  private final JpaAuthenticationAccounts accounts =
      new JpaAuthenticationAccounts(users, mock(AccountSummaryReader.class));

  @Test
  void translatesOnlyEmailUniquenessViolationAtFlush() {
    when(users.saveAndFlush(any())).thenThrow(violation("23505", "users_email_key"));
    assertThrows(
        DuplicateEmail.class,
        () ->
            accounts.registerWithPassword(new EmailAddress("owner@example.test"), "Owner", "hash"));
    assertThrows(
        DuplicateEmail.class, () -> accounts.registerWithGoogle("owner@example.test", "Owner"));
  }

  @Test
  void leavesUnrelatedIntegrityErrorsUnchanged() {
    var other = violation("23505", "users_pkey");
    when(users.saveAndFlush(any())).thenThrow(other);
    assertSame(
        other,
        assertThrows(
            DataIntegrityViolationException.class,
            () -> accounts.registerWithGoogle("owner@example.test", "Owner")));
  }

  private static DataIntegrityViolationException violation(String state, String name) {
    return new DataIntegrityViolationException(
        "failed",
        new ConstraintViolationException(
            "constraint violation", new SQLException("failed", state), name));
  }
}
