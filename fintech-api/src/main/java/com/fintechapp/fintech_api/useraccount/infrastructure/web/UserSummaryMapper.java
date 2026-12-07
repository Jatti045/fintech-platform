package com.fintechapp.fintech_api.useraccount.infrastructure.web;

import com.fintechapp.fintech_api.dto.user.UserSummaryResponse;
import com.fintechapp.fintech_api.useraccount.application.ports.UserAccounts;

final class UserSummaryMapper {
  private UserSummaryMapper() {}

  static UserSummaryResponse toResponse(UserAccounts.Profile user) {
    return new UserSummaryResponse(
        user.id(),
        user.username(),
        user.email(),
        user.profilePicture(),
        user.currency(),
        user.setupComplete(),
        user.expectedIncome(),
        user.actualIncome(),
        user.createdAt(),
        user.updatedAt());
  }
}
