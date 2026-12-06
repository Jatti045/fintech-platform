package com.fintechapp.fintech_api.profilepicture.application.api;

/** Stores a profile image and returns the reference needed to attach or clean up the asset. */
public interface ProfileImageStorage {
  UploadedImage uploadProfileImage(ProfilePictureUpload file, String ownerId);

  record UploadedImage(String url, String publicId) {}
}
