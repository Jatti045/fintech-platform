package com.fintechapp.fintech_api.useraccount.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.fintechapp.fintech_api.profilepicture.application.api.ProfileImageStorage;
import com.fintechapp.fintech_api.profilepicture.application.api.ProfileImageStorage.UploadedImage;
import com.fintechapp.fintech_api.profilepicture.application.api.ProfilePictureUpload;
import com.fintechapp.fintech_api.useraccount.application.UserApplicationService.Actor;
import com.fintechapp.fintech_api.useraccount.application.UserApplicationService.Failure;
import com.fintechapp.fintech_api.useraccount.application.UserApplicationService.PasswordChange;
import com.fintechapp.fintech_api.useraccount.application.UserApplicationService.Rejected;
import com.fintechapp.fintech_api.useraccount.application.ports.AccountDeletion;
import com.fintechapp.fintech_api.useraccount.application.ports.UserAccounts;
import com.fintechapp.fintech_api.useraccount.application.ports.UserFinancialViews;
import com.fintechapp.fintech_api.useraccount.application.ports.UserPasswordHashes;
import com.fintechapp.fintech_api.useraccount.application.ports.UserProfileImages;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class UserApplicationServiceTest {
  private final AccountDeletion deletion = mock(AccountDeletion.class);
  private final UserAccounts accounts = mock(UserAccounts.class);
  private final UserPasswordHashes passwords = mock(UserPasswordHashes.class);
  private final ProfileImageStorage storage = mock(ProfileImageStorage.class);
  private final UserProfileImages profiles = mock(UserProfileImages.class);
  private final UserFinancialViews views = mock(UserFinancialViews.class);
  private final UserApplicationService operations =
      new UserApplicationService(accounts, deletion, passwords, storage, profiles, views);
  private final Actor owner = new Actor("owner", 1);

  @Test
  void accountDeletionChecksOwnershipBeforeCallingThePort() {
    var rejected = assertThrows(Rejected.class, () -> operations.deleteAccount("other", owner));

    assertEquals(Failure.FORBIDDEN, rejected.failure());
    verifyNoInteractions(deletion, accounts, views);
  }

  @Test
  void accountDeletionRequestsInvalidationOnlyAfterAcceptingTheWrite() {
    var account = mock(AccountDeletion.LockedAccount.class);
    when(deletion.lock("owner")).thenReturn(Optional.of(account));

    operations.deleteAccount("owner", owner);

    var order = inOrder(deletion, account, views);
    order.verify(deletion).lock("owner");
    order.verify(account).enqueueRemoteCleanup();
    order.verify(account).removeOwnedData();
    order.verify(account).removeAccount();
    order.verify(views).invalidateAfterCommit("owner");
  }

  @Test
  void failedPurgeDoesNotRemoveTheAccountOrRequestInvalidation() {
    var account = mock(AccountDeletion.LockedAccount.class);
    var failure = new IllegalStateException("purge failed");
    when(deletion.lock("owner")).thenReturn(Optional.of(account));
    doThrow(failure).when(account).removeOwnedData();

    assertSame(
        failure,
        assertThrows(IllegalStateException.class, () -> operations.deleteAccount("owner", owner)));

    var order = inOrder(deletion, account);
    order.verify(deletion).lock("owner");
    order.verify(account).enqueueRemoteCleanup();
    order.verify(account).removeOwnedData();
    order.verifyNoMoreInteractions();
    verifyNoInteractions(views);
  }

  @Test
  void staleSessionCannotReachPasswordVerification() {
    when(accounts.lockCredentials("owner"))
        .thenReturn(Optional.of(new UserAccounts.Credentials(2, "stored-hash")));

    var rejected =
        assertThrows(
            Rejected.class,
            () -> operations.changePassword(owner, new PasswordChange("old", "new", "new")));

    assertEquals(Failure.SESSION_REVOKED, rejected.failure());
    verifyNoInteractions(passwords);
  }

  @Test
  void failedImageAttachmentSchedulesCleanupAndPropagatesTheOriginalFailure() {
    var file = new ProfilePictureUpload("image/png", 1, () -> new byte[] {1});
    var uploaded = new UploadedImage("https://example.test/image", "asset");
    var failure = new IllegalStateException("attachment failed");
    when(profiles.ownerExists("owner")).thenReturn(true);
    when(storage.uploadProfileImage(file, "owner")).thenReturn(uploaded);
    when(profiles.attach("owner", uploaded.url(), uploaded.publicId())).thenThrow(failure);

    assertSame(
        failure,
        assertThrows(
            IllegalStateException.class,
            () -> operations.uploadProfilePicture("owner", file, owner)));

    var order = inOrder(profiles, storage);
    order.verify(profiles).ownerExists("owner");
    order.verify(storage).uploadProfileImage(file, "owner");
    order.verify(profiles).attach("owner", uploaded.url(), uploaded.publicId());
    order.verify(profiles).scheduleUnattachedCleanup(uploaded.publicId());
  }
}
