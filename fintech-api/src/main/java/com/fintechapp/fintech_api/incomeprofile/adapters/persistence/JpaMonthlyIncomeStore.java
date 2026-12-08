package com.fintechapp.fintech_api.incomeprofile.adapters.persistence;

import com.fintechapp.fintech_api.incomeprofile.application.ports.MonthlyIncomeStore;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.model.UserMonthlyIncome;
import com.fintechapp.fintech_api.repository.UserMonthlyIncomeRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class JpaMonthlyIncomeStore implements MonthlyIncomeStore {

  private final UserMonthlyIncomeRepository userMonthlyIncomeRepository;

  private final UserRepository userRepository;

  public JpaMonthlyIncomeStore(
      UserMonthlyIncomeRepository userMonthlyIncomeRepository, UserRepository userRepository) {
    this.userMonthlyIncomeRepository = userMonthlyIncomeRepository;
    this.userRepository = userRepository;
  }

  @Override
  @Transactional(readOnly = true)
  public double resolveForMonth(String ownerId, Instant targetMonthStart) {
    return userMonthlyIncomeRepository
        .findTopByUser_IdAndMonthStartLessThanEqualOrderByMonthStartDesc(ownerId, targetMonthStart)
        .map(UserMonthlyIncome::getIncome)
        .orElse(0d);
  }

  @Override
  @Transactional
  public void upsertForMonth(String ownerId, Instant targetMonthStart, double income) {
    // Serialize every income write with currency changes, including direct callers.
    User lockedUser =
        userRepository
            .findByIdForUpdate(ownerId)
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));

    UserMonthlyIncome monthlyIncome =
        userMonthlyIncomeRepository
            .findByUser_IdAndMonthStart(ownerId, targetMonthStart)
            .orElseGet(() -> {
              UserMonthlyIncome created = new UserMonthlyIncome();
              created.setUser(lockedUser);
              created.setMonthStart(targetMonthStart);
              return created;
            });

    monthlyIncome.setIncome(income);
    userMonthlyIncomeRepository.save(monthlyIncome);
  }

  @Override
  @Transactional(readOnly = true)
  public boolean existsForUser(String userId) {
    return userMonthlyIncomeRepository.existsByUser_Id(userId);
  }

  @Override
  @Transactional
  public void deleteByUserId(String userId) {
    userMonthlyIncomeRepository.deleteByUser_Id(userId);
  }
}
