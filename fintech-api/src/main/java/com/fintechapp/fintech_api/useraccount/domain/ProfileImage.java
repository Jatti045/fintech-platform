package com.fintechapp.fintech_api.useraccount.domain;

/** Reference to a newly uploaded image managed by the profile-image store. */
public record ProfileImage(String url, String assetId) {
  public ProfileImage {
    if (url == null || url.isBlank() || assetId == null || assetId.isBlank()) {
      throw new IllegalArgumentException("A managed profile image requires a URL and asset ID.");
    }
  }
}
