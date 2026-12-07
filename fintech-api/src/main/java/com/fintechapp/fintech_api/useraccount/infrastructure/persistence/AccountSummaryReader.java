package com.fintechapp.fintech_api.useraccount.infrastructure.persistence;

import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.service.IncomeCalculationService;
import com.fintechapp.fintech_api.useraccount.application.ports.UserAccounts.Profile;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.springframework.stereotype.Component;

@Component
public class AccountSummaryReader {
  private final IncomeCalculationService income;

  public AccountSummaryReader(IncomeCalculationService income) {
    this.income = income;
  }

  public Profile read(User user) {
    LocalDate now = LocalDate.now(ZoneOffset.UTC);
    int month = now.getMonthValue() - 1;
    int year = now.getYear();
    return new Profile(
        user.getId(),
        user.getUsername(),
        user.getEmail(),
        user.getProfilePic(),
        user.getCurrency(),
        user.isSetupComplete(),
        income.resolveExpectedForMonth(user, year, month),
        income.resolveActualForMonth(user, year, month),
        user.getCreatedAt(),
        user.getUpdatedAt());
  }
}
