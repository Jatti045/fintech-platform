package com.fintechapp.fintech_api.integration.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.fintechapp.fintech_api.currencyupdate.infrastructure.web.StandaloneCurrencyController;
import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.dto.user.*;
import com.fintechapp.fintech_api.integration.support.BaseIntegrationTest;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.profilepicture.application.api.ProfileImageStorage.UploadedImage;
import com.fintechapp.fintech_api.profilepicture.application.api.ProfilePictureUpload;
import com.fintechapp.fintech_api.profilepicture.application.api.UpdatedProfilePicture;
import com.fintechapp.fintech_api.security.JwtService;
import com.fintechapp.fintech_api.security.TokenAuthenticationException;
import com.fintechapp.fintech_api.service.*;
import com.fintechapp.fintech_api.useraccount.domain.ProfileImage;
import com.fintechapp.fintech_api.useraccount.infrastructure.web.TransactionalUserFacade;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.function.Consumer;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Each service call uses its own committed transaction, with real overlapping requests. */
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class UserUpdateConcurrencyIntegrationTest extends BaseIntegrationTest {
  @Autowired TransactionalUserFacade users;
  @Autowired StandaloneCurrencyController currency;
  @Autowired AiPrivacyService privacy;
  @Autowired JwtService jwt;
  @Autowired PlatformTransactionManager manager;
  @Autowired JdbcTemplate jdbc;
  @Autowired ProfileImageCleanupJobs imageJobs;
  private ProfileImageCleanupWorker imageWorker;
  @MockitoBean CloudinaryProfileImageStorage cloud;
  @MockitoBean FinancialCacheInvalidator cache;
  private User actor;
  private AuthenticatedUser auth;

  @BeforeEach
  void prepare() {
    actor =
        createUser(
            "user-race-" + UUID.randomUUID() + "@example.com", "Password123!", "profile-owner");
    actor.replaceProfileImage(new ProfileImage("https://example.com/old.png", "old-asset"));
    actor = userRepository.saveAndFlush(actor);
    auth =
        new AuthenticatedUser(
            actor.getId(),
            actor.getEmail(),
            Instant.now().getEpochSecond(),
            actor.getSessionVersion());
    imageWorker = new ProfileImageCleanupWorker(imageJobs, cloud, Runnable::run);
    doAnswer(
            inv -> {
              assertNoTransaction();
              return null;
            })
        .when(cloud)
        .deleteImage(any());
  }

  @AfterEach
  void cleanup() {
    if (userRepository.existsById(actor.getId())) userRepository.deleteById(actor.getId());
    jdbc.update(
        "DELETE FROM profile_image_cleanup_jobs WHERE public_id IN"
            + " ('old-asset','new-asset','first.png-asset','second.png-asset',?)",
        "x".repeat(300));
  }

  private static void assertNoTransaction() {
    assertFalse(
        TransactionSynchronizationManager.isActualTransactionActive(),
        "Cloudinary must not hold a database transaction");
  }

  private static void await(CountDownLatch signal) throws InterruptedException {
    assertTrue(signal.await(10, TimeUnit.SECONDS));
  }

  private ProfilePictureUpload file() {
    return new ProfilePictureUpload("image/png", 3, () -> new byte[] {1, 2, 3});
  }

  private User current() {
    return userRepository.findById(actor.getId()).orElseThrow();
  }

  private void withBlockedUpload(Runnable concurrentChange, Consumer<UpdatedProfilePicture> after)
      throws Exception {
    var entered = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    when(cloud.uploadProfileImage(any(), eq(actor.getId())))
        .thenAnswer(inv -> {
          assertNoTransaction();
          entered.countDown();
          await(release);
          return new UploadedImage("https://example.com/new.png", "new-asset");
        });
    var pool = Executors.newFixedThreadPool(2);
    try {
      var uploading = pool.submit(() -> users.uploadProfilePicture(actor.getId(), file(), auth));
      await(entered);
      // Must finish while upload is blocked: it cannot share a long-running user lock.
      pool.submit(concurrentChange).get(5, TimeUnit.SECONDS);
      release.countDown();
      after.accept(uploading.get(10, TimeUnit.SECONDS));
    } finally {
      release.countDown();
      pool.shutdownNow();
      assertTrue(pool.awaitTermination(10, TimeUnit.SECONDS));
    }
  }

  @Test
  void uploadCannotReverseAConcurrentPasswordChangeOrSessionRevocation() throws Exception {
    String oldToken = jwt.generateToken(actor.getId(), actor.getEmail(), actor.getSessionVersion());
    withBlockedUpload(
        () ->
            users.changePassword(
                auth,
                new ChangePasswordRequest("Password123!", "NewPassword123!", "NewPassword123!")),
        response -> {
          User saved = current();
          assertTrue(
              passwordEncoder.matches(
                  "NewPassword123!", userRepository.findPasswordHashById(saved.getId())));
          assertEquals(1, saved.getSessionVersion());
          assertEquals("new-asset", saved.getProfilePicPublicId());
          assertEquals("https://example.com/new.png", response.profilePic());
          assertThrows(TokenAuthenticationException.class, () -> jwt.authenticate(oldToken));
        });
    imageWorker.processOne();
    verify(cloud).deleteImage("old-asset");
  }

  @Test
  void uploadCannotReverseConsentWithdrawalOrACurrencyChange() throws Exception {
    privacy.update(auth, new UpdateAiPrivacyRequest(true, "1"));
    withBlockedUpload(
        () -> {
          privacy.update(auth, new UpdateAiPrivacyRequest(false, null));
          currency.updateCurrency(auth, new UpdateCurrencyRequest("EUR"));
        },
        response -> {
          User saved = current();
          assertFalse(saved.isAiProcessingEnabled());
          assertEquals("1", saved.getAiConsentVersion());
          assertNotNull(saved.getAiConsentUpdatedAt());
          assertEquals("EUR", saved.getCurrency());
          assertEquals("profile-owner", saved.getUsername());
          assertEquals(actor.getEmail(), saved.getEmail());
          assertEquals("new-asset", saved.getProfilePicPublicId());
          assertFalse(privacy.get(auth).data().enabled());
        });
  }

  @Test
  void concurrentUploadsReplaceTheLatestAssetAndCleanUpEachSupersededPicture() throws Exception {
    var firstEntered = new CountDownLatch(1);
    var secondEntered = new CountDownLatch(1);
    var firstRelease = new CountDownLatch(1);
    var secondRelease = new CountDownLatch(1);
    var firstFile = file();
    var secondFile = file();
    when(cloud.uploadProfileImage(any(), eq(actor.getId())))
        .thenAnswer(inv -> {
          assertNoTransaction();
          ProfilePictureUpload request = inv.getArgument(0);
          String name;
          if (request == firstFile) {
            name = "first.png";
            firstEntered.countDown();
            await(firstRelease);
          } else {
            assertSame(secondFile, request);
            name = "second.png";
            secondEntered.countDown();
            await(secondRelease);
          }
          return new UploadedImage("https://example.com/" + name, name + "-asset");
        });
    var pool = Executors.newFixedThreadPool(2);
    try {
      var first = pool.submit(() -> users.uploadProfilePicture(actor.getId(), firstFile, auth));
      await(firstEntered);
      var second = pool.submit(() -> users.uploadProfilePicture(actor.getId(), secondFile, auth));
      await(secondEntered);
      firstRelease.countDown();
      first.get(10, TimeUnit.SECONDS);
      secondRelease.countDown();
      second.get(10, TimeUnit.SECONDS);
      assertEquals("second.png-asset", current().getProfilePicPublicId());
      imageWorker.processOne();
      imageWorker.processOne();
      verify(cloud).deleteImage("old-asset");
      verify(cloud).deleteImage("first.png-asset");
      verify(cloud, never()).deleteImage("second.png-asset");
    } finally {
      firstRelease.countDown();
      secondRelease.countDown();
      pool.shutdownNow();
      assertTrue(pool.awaitTermination(10, TimeUnit.SECONDS));
    }
  }

  @Test
  void deletionDuringAnUploadDoesNotDeleteTheNewPicture() throws Exception {
    withBlockedUpload(
        () -> {
          users.deleteProfilePicture(actor.getId(), auth);
          assertNull(current().getProfilePic());
        },
        response -> assertEquals("new-asset", current().getProfilePicPublicId()));
    imageWorker.processOne();
    verify(cloud, times(1)).deleteImage("old-asset");
    verify(cloud, never()).deleteImage("new-asset");
  }

  @Test
  void cleanupOnlyRunsAfterThePictureRemovalHasCommitted() {
    privacy.update(auth, new UpdateAiPrivacyRequest(true, "1"));
    privacy.update(auth, new UpdateAiPrivacyRequest(false, null));
    doAnswer(
            inv -> {
              assertNoTransaction();
              assertNull(current().getProfilePic());
              assertNull(current().getProfilePicPublicId());
              assertFalse(current().isAiProcessingEnabled());
              return null;
            })
        .when(cloud)
        .deleteImage("old-asset");
    var response = users.deleteProfilePicture(actor.getId(), auth);
    assertNull(response.data().profilePic());
    imageWorker.processOne();
    verify(cloud).deleteImage("old-asset");
  }

  @Test
  void databaseFailureCleansUpTheNewUploadAndPreservesThePreviousPicture() {
    when(cloud.uploadProfileImage(any(), eq(actor.getId())))
        .thenAnswer(inv -> {
          assertNoTransaction();
          return new UploadedImage("https://example.com/new.png", "x".repeat(300));
        });
    assertThrows(
        org.springframework.dao.DataIntegrityViolationException.class,
        () -> users.uploadProfilePicture(actor.getId(), file(), auth));
    assertEquals("old-asset", current().getProfilePicPublicId());
    imageWorker.processOne();
    verify(cloud).deleteImage("x".repeat(300));
    verify(cloud, never()).deleteImage("old-asset");
  }

  @Test
  void accountDeletionRollbackPreservesTheAccountAndDiscardsCleanupIntent() {
    new TransactionTemplate(manager)
        .executeWithoutResult(status -> {
          users.deleteAccount(actor.getId(), auth);
          status.setRollbackOnly();
        });

    assertEquals("old-asset", current().getProfilePicPublicId());
    assertEquals(
        0,
        jdbc.queryForObject(
            "SELECT count(*) FROM profile_image_cleanup_jobs WHERE public_id = ?",
            Integer.class,
            "old-asset"));
  }

  @Test
  void accountDeletionSurvivesAnOutageAndAnAbandonedCleanupLease() {
    doThrow(new IllegalStateException("Cloud unavailable"))
        .doNothing()
        .when(cloud)
        .deleteImage("old-asset");
    users.deleteAccount(actor.getId(), auth);
    assertFalse(userRepository.existsById(actor.getId()));
    imageWorker.processOne();
    assertTrue(imageJobs.claimNext().isEmpty());
    jdbc.update(
        "UPDATE profile_image_cleanup_jobs SET next_attempt_at=NOW() WHERE public_id='old-asset'");
    var abandoned = imageJobs.claimNext().orElseThrow();
    assertTrue(imageJobs.claimNext().isEmpty());
    jdbc.update(
        "UPDATE profile_image_cleanup_jobs SET lease_expires_at=NOW()-INTERVAL '1 second' WHERE"
            + " public_id='old-asset'");
    var restarted = new ProfileImageCleanupWorker(imageJobs, cloud, Runnable::run);
    restarted.processOne();
    assertFalse(imageJobs.complete(abandoned));
    restarted.processOne();
    verify(cloud, times(2)).deleteImage("old-asset");
  }

  @Test
  void replacementRemainsActiveWhenCleanupFailsAndDuplicateWorkCoalesces() {
    when(cloud.uploadProfileImage(any(), eq(actor.getId())))
        .thenReturn(new UploadedImage("https://example.com/new.png", "new-asset"));
    users.uploadProfilePicture(actor.getId(), file(), auth);
    imageJobs.enqueueUnattached("old-asset");
    imageJobs.enqueueUnattached("new-asset");
    doThrow(new IllegalStateException("Cloud unavailable"))
        .doNothing()
        .when(cloud)
        .deleteImage("old-asset");
    imageWorker.processOne();
    assertEquals("new-asset", current().getProfilePicPublicId());
    jdbc.update(
        "UPDATE profile_image_cleanup_jobs SET next_attempt_at=NOW() WHERE public_id='old-asset'");
    imageWorker.processOne();
    imageWorker.processOne();
    verify(cloud, times(2)).deleteImage("old-asset");
    verify(cloud, never()).deleteImage("new-asset");
  }

  @Test
  void externalUploadFailureLeavesAllAccountFieldsUntouched() {
    long version = current().getUpdateVersion();
    when(cloud.uploadProfileImage(any(), eq(actor.getId())))
        .thenAnswer(inv -> {
          assertNoTransaction();
          throw new IllegalStateException("Cloud unavailable");
        });
    assertThrows(
        IllegalStateException.class, () -> users.uploadProfilePicture(actor.getId(), file(), auth));
    assertEquals(version, current().getUpdateVersion());
    assertEquals("old-asset", current().getProfilePicPublicId());
    verify(cloud, never()).deleteImage(any());
  }

  @Test
  void anAccountDeletedDuringUploadIsNotRecreatedAndTheNewAssetIsRemoved() throws Exception {
    var entered = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    when(cloud.uploadProfileImage(any(), eq(actor.getId())))
        .thenAnswer(inv -> {
          assertNoTransaction();
          entered.countDown();
          await(release);
          return new UploadedImage("https://example.com/new.png", "new-asset");
        });
    var pool = Executors.newSingleThreadExecutor();
    try {
      var upload = pool.submit(() -> users.uploadProfilePicture(actor.getId(), file(), auth));
      await(entered);
      users.deleteAccount(actor.getId(), auth);
      release.countDown();
      var failure = assertThrows(ExecutionException.class, () -> upload.get(10, TimeUnit.SECONDS));
      assertEquals(
          404,
          ((org.springframework.web.server.ResponseStatusException) failure.getCause())
              .getStatusCode()
              .value());
      assertFalse(userRepository.existsById(actor.getId()));
      imageWorker.processOne();
      imageWorker.processOne();
      verify(cloud).deleteImage("new-asset");
    } finally {
      release.countDown();
      pool.shutdownNow();
      assertTrue(pool.awaitTermination(10, TimeUnit.SECONDS));
    }
  }

  @Test
  void surroundingTransactionsAreSuspendedForCloudOperations() {
    when(cloud.uploadProfileImage(any(), eq(actor.getId())))
        .thenAnswer(inv -> {
          assertNoTransaction();
          return new UploadedImage("https://example.com/new.png", "new-asset");
        });
    new TransactionTemplate(manager)
        .execute(status -> {
          assertTrue(TransactionSynchronizationManager.isActualTransactionActive());
          users.uploadProfilePicture(actor.getId(), file(), auth);
          users.deleteProfilePicture(actor.getId(), auth);
          return null;
        });
    imageWorker.processOne();
    imageWorker.processOne();
    verify(cloud).deleteImage("old-asset");
    verify(cloud).deleteImage("new-asset");
  }

  @Test
  void aStaleManagedWriterFailsInsteadOfUndoingConsentWithdrawal() throws Exception {
    privacy.update(auth, new UpdateAiPrivacyRequest(true, "1"));
    var read = new CountDownLatch(1);
    var write = new CountDownLatch(1);
    var pool = Executors.newSingleThreadExecutor();
    try {
      var staleWrite =
          pool.submit(() ->
              new TransactionTemplate(manager)
                  .execute(status -> {
                    User stale = userRepository.findById(actor.getId()).orElseThrow();
                    read.countDown();
                    try {
                      await(write);
                    } catch (InterruptedException e) {
                      Thread.currentThread().interrupt();
                      throw new RuntimeException(e);
                    }
                    stale.replaceProfileImage(
                        new ProfileImage("https://example.com/stale.png", "stale-asset"));
                    userRepository.saveAndFlush(stale);
                    return null;
                  }));
      await(read);
      privacy.update(auth, new UpdateAiPrivacyRequest(false, null));
      write.countDown();
      var error =
          assertThrows(ExecutionException.class, () -> staleWrite.get(10, TimeUnit.SECONDS));
      assertInstanceOf(OptimisticLockingFailureException.class, error.getCause());
      assertFalse(current().isAiProcessingEnabled());
      assertEquals("old-asset", current().getProfilePicPublicId());
    } finally {
      write.countDown();
      pool.shutdownNow();
      assertTrue(pool.awaitTermination(10, TimeUnit.SECONDS));
    }
  }

  @Test
  void aStaleDetachedSnapshotCannotRestoreOtherAccountInformation() {
    User stale = current();
    currency.updateCurrency(auth, new UpdateCurrencyRequest("CAD"));
    stale.replaceProfileImage(new ProfileImage("https://example.com/stale.png", "stale-asset"));
    assertThrows(OptimisticLockingFailureException.class, () -> userRepository.saveAndFlush(stale));
    assertEquals("CAD", current().getCurrency());
    assertEquals("old-asset", current().getProfilePicPublicId());
  }

  @Test
  void migrationPreservesAccountDataAndExistingVersionValues() throws Exception {
    String schema = "user_updates_" + UUID.randomUUID().toString().replace("-", "");
    String sql;
    try (var resource =
        getClass().getResourceAsStream("/db/migration/V27__user_update_version.sql")) {
      sql =
          new String(resource.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8)
              .replace("ALTER TABLE users", "ALTER TABLE " + schema + ".users");
    }
    jdbc.execute("CREATE SCHEMA " + schema);
    try {
      jdbc.execute(
          "CREATE TABLE "
              + schema
              + ".users(id TEXT PRIMARY KEY, password TEXT, session_version BIGINT,"
              + " ai_processing_enabled BOOLEAN)");
      jdbc.execute("INSERT INTO " + schema + ".users VALUES ('legacy','hash',3,FALSE)");
      jdbc.execute(sql);
      assertEquals(
          0, jdbc.queryForObject("SELECT update_version FROM " + schema + ".users", Long.class));
      jdbc.execute("UPDATE " + schema + ".users SET update_version=7");
      jdbc.execute(sql);
      assertEquals(
          7, jdbc.queryForObject("SELECT update_version FROM " + schema + ".users", Long.class));
      assertEquals(
          "hash", jdbc.queryForObject("SELECT password FROM " + schema + ".users", String.class));
      assertEquals(
          3, jdbc.queryForObject("SELECT session_version FROM " + schema + ".users", Long.class));
      assertFalse(
          jdbc.queryForObject(
              "SELECT ai_processing_enabled FROM " + schema + ".users", Boolean.class));
    } finally {
      jdbc.execute("DROP SCHEMA " + schema + " CASCADE");
    }
  }
}
