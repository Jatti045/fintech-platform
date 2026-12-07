package com.fintechapp.fintech_api.useraccount.adapters.persistence;

import com.fintechapp.fintech_api.profilepicture.application.api.UpdatedProfilePicture;
import com.fintechapp.fintech_api.repository.PasswordResetTokenRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.service.ProfileImageCleanupJobs;
import com.fintechapp.fintech_api.useraccount.application.ports.UserAccounts;
import com.fintechapp.fintech_api.useraccount.application.ports.UserProfileImages;
import com.fintechapp.fintech_api.useraccount.domain.ProfileImage;
import com.fintechapp.fintech_api.useraccount.infrastructure.persistence.AccountSummaryReader;
import com.fintechapp.fintech_api.useraccount.infrastructure.persistence.ProfilePictureStore;
import java.util.Optional;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaUserAccountAdapter implements UserAccounts, UserProfileImages {
  private final UserRepository users;
  private final PasswordResetTokenRepository resetTokens;
  private final AccountSummaryReader summaries;
  private final ProfilePictureStore pictures;
  private final ProfileImageCleanupJobs cleanup;

  public JpaUserAccountAdapter(
      UserRepository users,
      PasswordResetTokenRepository resetTokens,
      AccountSummaryReader summaries,
      ProfilePictureStore pictures,
      ProfileImageCleanupJobs cleanup) {
    this.users = users;
    this.resetTokens = resetTokens;
    this.summaries = summaries;
    this.pictures = pictures;
    this.cleanup = cleanup;
  }

  @Override
  public Optional<Profile> findProfile(String ownerId) {
    return users.findById(ownerId).map(summaries::read);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Optional<Credentials> lockCredentials(String ownerId) {
    return users
        .findByIdForUpdate(ownerId)
        .map(
            user -> new Credentials(user.getSessionVersion(), users.findPasswordHashById(ownerId)));
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void changePasswordAndRevokeSessions(String ownerId, String passwordHash) {
    users.replacePasswordAndRevokeSessions(ownerId, passwordHash);
    resetTokens.deleteByUser_Id(ownerId);
  }

  @Override
  public boolean ownerExists(String ownerId) {
    return users.existsById(ownerId);
  }

  @Override
  public UpdatedProfilePicture attach(String ownerId, String url, String assetId) {
    var user = pictures.replace(ownerId, new ProfileImage(url, assetId));
    return new UpdatedProfilePicture(
        user.getId(),
        user.getUsername(),
        user.getEmail(),
        user.getProfilePic(),
        user.getCreatedAt(),
        user.getUpdatedAt());
  }

  @Override
  public Profile remove(String ownerId) {
    return summaries.read(pictures.remove(ownerId));
  }

  @Override
  public void scheduleUnattachedCleanup(String assetId) {
    cleanup.enqueueUnattached(assetId);
  }
}
