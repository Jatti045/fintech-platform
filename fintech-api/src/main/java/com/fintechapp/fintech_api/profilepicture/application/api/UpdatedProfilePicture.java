package com.fintechapp.fintech_api.profilepicture.application.api;

import java.time.Instant;

/** Profile snapshot after an image is attached. */
public record UpdatedProfilePicture(
    String id,
    String username,
    String email,
    String profilePic,
    Instant createdAt,
    Instant updatedAt) {}
