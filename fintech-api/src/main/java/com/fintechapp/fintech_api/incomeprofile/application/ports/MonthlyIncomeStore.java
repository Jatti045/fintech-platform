package com.fintechapp.fintech_api.incomeprofile.application.ports;

import java.time.Instant;

public interface MonthlyIncomeStore {
  double resolveForMonth(String ownerId, Instant monthStart);

  void upsertForMonth(String ownerId, Instant monthStart, double income);

  boolean existsForUser(String ownerId);

  void deleteByUserId(String ownerId);
}
