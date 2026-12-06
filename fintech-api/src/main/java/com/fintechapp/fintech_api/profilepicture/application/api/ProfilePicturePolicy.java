package com.fintechapp.fintech_api.profilepicture.application.api;

import java.util.Locale;
import java.util.Optional;
import java.util.Set;

public final class ProfilePicturePolicy {
  private static final Set<String> ALLOWED_MIME_TYPES =
      Set.of("image/jpeg", "image/jpg", "image/png", "image/webp");
  private static final long MAX_FILE_SIZE_BYTES = 5L * 1024 * 1024;

  private ProfilePicturePolicy() {}

  public static Optional<String> validationError(ProfilePictureUpload file) {
    if (file == null || file.size() <= 0) {
      return Optional.of("No file uploaded.");
    }
    String type = file.contentType();
    if (type == null || !ALLOWED_MIME_TYPES.contains(type.toLowerCase(Locale.ROOT))) {
      return Optional.of("Invalid file type. Only JPEG, PNG, and WebP images are allowed.");
    }
    if (file.size() > MAX_FILE_SIZE_BYTES) {
      return Optional.of("File too large. Maximum file size is 5MB.");
    }
    return Optional.empty();
  }
}
