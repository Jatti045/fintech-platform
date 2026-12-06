package com.fintechapp.fintech_api.useraccount.application.ports;

import com.fintechapp.fintech_api.profilepicture.application.api.UpdatedProfilePicture;

public interface UserProfileImages {
  boolean ownerExists(String ownerId);

  UpdatedProfilePicture attach(String ownerId, String url, String assetId);

  UserAccounts.Profile remove(String ownerId);

  void scheduleUnattachedCleanup(String assetId);
}
