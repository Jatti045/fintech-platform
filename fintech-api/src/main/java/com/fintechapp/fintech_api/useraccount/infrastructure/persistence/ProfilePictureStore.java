package com.fintechapp.fintech_api.useraccount.infrastructure.persistence;

import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.service.ProfileImageCleanupJobs;
import com.fintechapp.fintech_api.useraccount.domain.ProfileImage;
import java.util.Objects;
import java.util.function.Consumer;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Owns the short transaction that attaches or removes an image after external upload. */
@Service
public class ProfilePictureStore {
  private final UserRepository users;
  private final ProfileImageCleanupJobs cleanup;

  public ProfilePictureStore(UserRepository users, ProfileImageCleanupJobs cleanup) {
    this.users = users;
    this.cleanup = cleanup;
  }

  @Transactional
  public User replace(String userId, ProfileImage image) {
    return update(userId, user -> user.replaceProfileImage(image));
  }

  @Transactional
  public User remove(String userId) {
    return update(userId, User::removeProfileImage);
  }

  private User update(String userId, Consumer<User> change) {
    User user =
        users
            .findByIdForUpdate(userId)
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
    String previousAssetId = user.getProfilePicPublicId();
    change.accept(user);
    // Flush the generated timestamp/version and surface write failures before scheduling cleanup.
    users.saveAndFlush(user);
    if (!Objects.equals(previousAssetId, user.getProfilePicPublicId())) {
      cleanup.enqueue(previousAssetId);
    }
    return user;
  }
}
