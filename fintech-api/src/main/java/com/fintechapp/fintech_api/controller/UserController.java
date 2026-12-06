package com.fintechapp.fintech_api.controller;

import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.dto.common.ApiMessageResponse;
import com.fintechapp.fintech_api.dto.user.ChangePasswordRequest;
import com.fintechapp.fintech_api.dto.user.ProfilePictureUploadResponse;
import com.fintechapp.fintech_api.dto.user.ProfilePictureUserResponse;
import com.fintechapp.fintech_api.dto.user.UserDataResponse;
import com.fintechapp.fintech_api.profilepicture.application.api.ProfilePictureUpload;
import com.fintechapp.fintech_api.useraccount.infrastructure.web.TransactionalUserFacade;
import jakarta.validation.Valid;
import java.io.IOException;
import java.io.UncheckedIOException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/users")
public class UserController {

  private final TransactionalUserFacade userFacade;

  public UserController(TransactionalUserFacade userFacade) {
    this.userFacade = userFacade;
  }

  @DeleteMapping("/{userId}")
  public ApiMessageResponse deleteAccount(
      @PathVariable String userId, @AuthenticationPrincipal AuthenticatedUser authenticatedUser) {
    return userFacade.deleteAccount(userId, authenticatedUser);
  }

  @PostMapping(
      path = "/{userId}/profile-picture",
      consumes = {"multipart/form-data"})
  public ProfilePictureUploadResponse uploadProfilePicture(
      @PathVariable String userId,
      @RequestParam("profilePicture") MultipartFile file,
      @AuthenticationPrincipal AuthenticatedUser authenticatedUser) {
    var updated =
        userFacade.uploadProfilePicture(
            userId,
            new ProfilePictureUpload(
                file.getContentType(), file.getSize(), () -> readContent(file)),
            authenticatedUser);
    return new ProfilePictureUploadResponse(
        true,
        "Profile picture uploaded successfully.",
        new ProfilePictureUserResponse(
            updated.id(),
            updated.username(),
            updated.email(),
            updated.profilePic(),
            updated.createdAt(),
            updated.updatedAt()));
  }

  private static byte[] readContent(MultipartFile file) {
    try {
      return file.getBytes();
    } catch (IOException ex) {
      throw new UncheckedIOException(ex);
    }
  }

  @DeleteMapping("/{userId}/profile-picture")
  public UserDataResponse deleteProfilePicture(
      @PathVariable String userId, @AuthenticationPrincipal AuthenticatedUser authenticatedUser) {
    return userFacade.deleteProfilePicture(userId, authenticatedUser);
  }

  @PatchMapping("/me/password")
  public ApiMessageResponse changePassword(
      @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
      @Valid @RequestBody ChangePasswordRequest request) {
    return userFacade.changePassword(authenticatedUser, request);
  }
}
