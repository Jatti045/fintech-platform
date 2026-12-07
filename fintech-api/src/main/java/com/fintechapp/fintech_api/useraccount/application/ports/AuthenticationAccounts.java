package com.fintechapp.fintech_api.useraccount.application.ports;

import com.fintechapp.fintech_api.useraccount.application.ports.UserAccounts.Profile;
import com.fintechapp.fintech_api.useraccount.domain.EmailAddress;
import java.util.Optional;

/** Authentication reads and creation participate in the caller's transaction. */
public interface AuthenticationAccounts {
  /** Holds the account row lock until the transaction ends if an account exists. */
  Optional<Account> lockByEmail(String email);

  boolean emailExists(EmailAddress email);

  Account registerWithPassword(EmailAddress email, String username, String passwordHash);

  Account registerWithGoogle(String email, String username);

  /** Called after locking the account and confirming that it uses password authentication. */
  String passwordHash(String accountId);

  Profile profile(String accountId);

  record Account(String id, String email, long sessionVersion, boolean googleAccount) {}

  /** Insert lost a race on the unique users.email constraint. The transaction must roll back. */
  final class DuplicateEmail extends RuntimeException {}
}
