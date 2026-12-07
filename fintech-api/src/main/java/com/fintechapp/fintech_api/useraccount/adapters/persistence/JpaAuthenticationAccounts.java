package com.fintechapp.fintech_api.useraccount.adapters.persistence;

import com.fintechapp.fintech_api.model.AuthProvider;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.useraccount.application.ports.AuthenticationAccounts;
import com.fintechapp.fintech_api.useraccount.application.ports.UserAccounts.Profile;
import com.fintechapp.fintech_api.useraccount.domain.EmailAddress;
import com.fintechapp.fintech_api.useraccount.infrastructure.persistence.AccountSummaryReader;
import java.util.Optional;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
@Transactional(propagation = Propagation.MANDATORY)
public class JpaAuthenticationAccounts implements AuthenticationAccounts {
  private final UserRepository users;
  private final AccountSummaryReader summaries;

  public JpaAuthenticationAccounts(UserRepository users, AccountSummaryReader summaries) {
    this.users = users;
    this.summaries = summaries;
  }

  @Override
  public Optional<Account> lockByEmail(String email) {
    return users.findByEmailForUpdate(email).map(JpaAuthenticationAccounts::account);
  }

  @Override
  public boolean emailExists(EmailAddress email) {
    return users.existsByEmail(email.value());
  }

  @Override
  public Account registerWithPassword(EmailAddress email, String username, String passwordHash) {
    return insert(User.registerWithPassword(email.value(), username, passwordHash));
  }

  @Override
  public Account registerWithGoogle(String email, String username) {
    return insert(User.registerWithGoogle(email, username));
  }

  @Override
  public String passwordHash(String accountId) {
    return users.findPasswordHashById(accountId);
  }

  @Override
  public Profile profile(String accountId) {
    return summaries.read(users.findById(accountId).orElseThrow());
  }

  private Account insert(User user) {
    try {
      return account(users.saveAndFlush(user));
    } catch (DataIntegrityViolationException failure) {
      for (Throwable cause = failure.getCause(); cause != null; cause = cause.getCause()) {
        if (cause instanceof ConstraintViolationException violation
            && "23505".equals(violation.getSQLState())
            && "users_email_key".equals(violation.getConstraintName())) {
          throw new DuplicateEmail();
        }
      }
      throw failure;
    }
  }

  private static Account account(User user) {
    return new Account(
        user.getId(),
        user.getEmail(),
        user.getSessionVersion(),
        user.getAuthProvider() == AuthProvider.GOOGLE);
  }
}
