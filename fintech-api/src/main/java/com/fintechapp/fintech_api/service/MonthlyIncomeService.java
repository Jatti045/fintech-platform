package com.fintechapp.fintech_api.service;

import com.fintechapp.fintech_api.incomeprofile.application.ports.MonthlyIncomeStore;
import com.fintechapp.fintech_api.incomeprofile.domain.IncomeMonth;
import com.fintechapp.fintech_api.model.User;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MonthlyIncomeService {

  private final MonthlyIncomeStore store;

  public MonthlyIncomeService(MonthlyIncomeStore store) {
    this.store = store;
  }

  @Transactional(readOnly = true)
  public double resolveForMonth(User user, int year, int month) {
    return store.resolveForMonth(user.getId(), monthStart(year, month));
  }

  @Transactional(readOnly = true)
  public double resolveForCurrentMonth(User user) {
    LocalDate utcNow = LocalDate.now(ZoneOffset.UTC);
    return resolveForMonth(user, utcNow.getYear(), utcNow.getMonthValue() - 1);
  }

  @Transactional
  public void upsertForMonth(User user, int year, int month, double income) {
    if (!Double.isFinite(income)) {
      throw new IllegalArgumentException("Monthly income must be finite.");
    }
    store.upsertForMonth(user.getId(), monthStart(year, month), income);
  }

  @Transactional(readOnly = true)
  public boolean existsForUser(String userId) {
    return store.existsForUser(userId);
  }

  @Transactional
  public void deleteByUserId(String userId) {
    store.deleteByUserId(userId);
  }

  public Instant monthStart(int year, int month) {
    try {
      return new IncomeMonth(year, month).start();
    } catch (IncomeMonth.InvalidPeriod invalid) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid month/year value");
    }
  }
}
