package com.fintechapp.fintech_api.useraccount.adapters.persistence;

import com.fintechapp.fintech_api.banking.application.api.RemoveOwnerBankConnections;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.profilepicture.application.api.UpdatedProfilePicture;
import com.fintechapp.fintech_api.repository.BudgetRepository;
import com.fintechapp.fintech_api.repository.CategorizationRuleRepository;
import com.fintechapp.fintech_api.repository.PasswordResetTokenRepository;
import com.fintechapp.fintech_api.repository.PendingClassificationHandoffRepository;
import com.fintechapp.fintech_api.repository.RuleApplicationRepository;
import com.fintechapp.fintech_api.repository.TransactionRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.service.IncomeCalculationService;
import com.fintechapp.fintech_api.service.MonthlyIncomeService;
import com.fintechapp.fintech_api.service.ProfileImageCleanupJobs;
import com.fintechapp.fintech_api.service.ProfilePictureStore;
import com.fintechapp.fintech_api.useraccount.application.ports.UserAccounts;
import com.fintechapp.fintech_api.useraccount.application.ports.UserProfileImages;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Optional;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaUserAccountAdapter implements UserAccounts, UserProfileImages {
  private final UserRepository users;
  private final TransactionRepository transactions;
  private final BudgetRepository budgets;
  private final RemoveOwnerBankConnections bankConnections;
  private final PasswordResetTokenRepository resetTokens;
  private final MonthlyIncomeService monthlyIncome;
  private final IncomeCalculationService income;
  private final ProfilePictureStore pictures;
  private final ProfileImageCleanupJobs cleanup;
  private final CategorizationRuleRepository rules;
  private final RuleApplicationRepository ruleApplications;
  private final PendingClassificationHandoffRepository pendingChoices;

  public JpaUserAccountAdapter(
      UserRepository users,
      TransactionRepository transactions,
      BudgetRepository budgets,
      RemoveOwnerBankConnections bankConnections,
      PasswordResetTokenRepository resetTokens,
      MonthlyIncomeService monthlyIncome,
      IncomeCalculationService income,
      ProfilePictureStore pictures,
      ProfileImageCleanupJobs cleanup,
      CategorizationRuleRepository rules,
      RuleApplicationRepository ruleApplications,
      PendingClassificationHandoffRepository pendingChoices) {
    this.users = users;
    this.transactions = transactions;
    this.budgets = budgets;
    this.bankConnections = bankConnections;
    this.resetTokens = resetTokens;
    this.monthlyIncome = monthlyIncome;
    this.income = income;
    this.pictures = pictures;
    this.cleanup = cleanup;
    this.rules = rules;
    this.ruleApplications = ruleApplications;
    this.pendingChoices = pendingChoices;
  }

  @Override
  public Optional<Profile> findProfile(String ownerId) {
    return users.findById(ownerId).map(this::profile);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean deleteAccount(String ownerId) {
    var account = users.findByIdForUpdate(ownerId);
    if (account.isEmpty()) return false;
    var user = account.get();

    // Write remote cleanup intent before removing the local references.
    bankConnections.enqueueRevocations(ownerId);
    cleanup.enqueue(user.getProfilePicPublicId());
    pendingChoices.deleteByUser_Id(ownerId);
    ruleApplications.deleteByUser_Id(ownerId);
    rules.deleteByUser_Id(ownerId);
    transactions.deleteByUser_Id(ownerId);
    budgets.deleteByUser_Id(ownerId);
    resetTokens.deleteByUser_Id(ownerId);
    bankConnections.removeConnections(ownerId);
    monthlyIncome.deleteByUserId(ownerId);
    users.delete(user);
    return true;
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Optional<Credentials> lockCredentials(String ownerId) {
    return users
        .findByIdForUpdate(ownerId)
        .map(user -> new Credentials(user.getSessionVersion(), user.getPassword()));
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void changePasswordAndRevokeSessions(String ownerId, String passwordHash) {
    users.replacePasswordAndRevokeSessions(ownerId, passwordHash);
    resetTokens.deleteByUser_Id(ownerId);
  }

  @Override
  public boolean ownerExists(String ownerId) {
    return users.existsById(ownerId);
  }

  @Override
  public UpdatedProfilePicture attach(String ownerId, String url, String assetId) {
    var user = pictures.replace(ownerId, url, assetId);
    return new UpdatedProfilePicture(
        user.getId(),
        user.getUsername(),
        user.getEmail(),
        user.getProfilePic(),
        user.getCreatedAt(),
        user.getUpdatedAt());
  }

  @Override
  public Profile remove(String ownerId) {
    return profile(pictures.replace(ownerId, null, null));
  }

  @Override
  public void scheduleUnattachedCleanup(String assetId) {
    cleanup.enqueueUnattached(assetId);
  }

  private Profile profile(User user) {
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
