package com.fintechapp.fintech_api.support;

import com.fintechapp.fintech_api.model.User;
import org.springframework.test.util.ReflectionTestUtils;

/** Simulates an account whose ID has already been assigned by Hibernate in tests without a DB. */
public final class UserFixtures {
  private UserFixtures() {}

  public static User userWithId(String id) {
    return userWithId(id, "test@example.com");
  }

  public static User userWithId(String id, String email) {
    User user = User.registerWithPassword(email, "testuser", "test-password-hash");
    ReflectionTestUtils.setField(user, "id", id);
    return user;
  }
}
