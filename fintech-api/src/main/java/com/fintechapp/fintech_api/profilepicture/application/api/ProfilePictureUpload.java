package com.fintechapp.fintech_api.profilepicture.application.api;

import java.util.function.Supplier;

/** Upload metadata and deferred access to the content after authorization and validation. */
public record ProfilePictureUpload(String contentType, long size, Supplier<byte[]> content) {}
