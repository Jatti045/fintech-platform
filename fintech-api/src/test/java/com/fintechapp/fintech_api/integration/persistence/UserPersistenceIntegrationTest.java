package com.fintechapp.fintech_api.integration.persistence;

import static org.junit.jupiter.api.Assertions.*;

import com.fintechapp.fintech_api.integration.support.BaseIntegrationTest;
import com.fintechapp.fintech_api.model.AuthProvider;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.useraccount.domain.ProfileImage;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;

class UserPersistenceIntegrationTest extends BaseIntegrationTest {
  @Autowired private EntityManager em;

  @ParameterizedTest
  @EnumSource(AuthProvider.class)
  void factoryAccountPersistsHydratesAndSupportsVersionedProfileUpdates(AuthProvider provider) {
    String email =
        "factory-" + provider.name().toLowerCase(java.util.Locale.ROOT) + "@example.test";
    String name = "Display Name";
    String hash = provider == AuthProvider.EMAIL ? passwordEncoder.encode("Password123!") : null;
    User newAccount =
        provider == AuthProvider.EMAIL
            ? User.registerWithPassword(email, name, hash)
            : User.registerWithGoogle(email, name);

    String id = userRepository.saveAndFlush(newAccount).getId();
    assertNotNull(id);
    em.clear();
    User hydrated = userRepository.findById(id).orElseThrow();
    assertNotSame(newAccount, hydrated);
    assertEquals(email, hydrated.getEmail());
    assertEquals(name, hydrated.getUsername());
    assertEquals(provider, hydrated.getAuthProvider());
    assertEquals(hash, userRepository.findPasswordHashById(hydrated.getId()));
    assertNotNull(hydrated.getCreatedAt());
    assertNotNull(hydrated.getUpdatedAt());
    assertEquals(0, hydrated.getSessionVersion());
    long beforeVersion = hydrated.getUpdateVersion();
    var createdAt = hydrated.getCreatedAt();

    hydrated.replaceProfileImage(new ProfileImage("https://example.test/new.png", "asset"));
    em.flush();
    em.clear();

    User updated = userRepository.findById(id).orElseThrow();
    assertEquals("https://example.test/new.png", updated.getProfilePic());
    assertEquals("asset", updated.getProfilePicPublicId());
    assertEquals(beforeVersion + 1, updated.getUpdateVersion());
    assertEquals(createdAt, updated.getCreatedAt());
    assertEquals(hash, userRepository.findPasswordHashById(updated.getId()));
    assertEquals(0, updated.getSessionVersion());
  }
}
