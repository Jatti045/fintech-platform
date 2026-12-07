package com.fintechapp.fintech_api.useraccount.adapters.persistence;

import com.fintechapp.fintech_api.banking.application.api.RemoveOwnerBankConnections;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.repository.BudgetRepository;
import com.fintechapp.fintech_api.repository.CategorizationRuleRepository;
import com.fintechapp.fintech_api.repository.PasswordResetTokenRepository;
import com.fintechapp.fintech_api.repository.PendingClassificationHandoffRepository;
import com.fintechapp.fintech_api.repository.RuleApplicationRepository;
import com.fintechapp.fintech_api.repository.TransactionRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.service.MonthlyIncomeService;
import com.fintechapp.fintech_api.service.ProfileImageCleanupJobs;
import com.fintechapp.fintech_api.useraccount.application.ports.AccountDeletion;
import java.util.Optional;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaAccountDeletion implements AccountDeletion {
  private final UserRepository users;
  private final TransactionRepository transactions;
  private final BudgetRepository budgets;
  private final RemoveOwnerBankConnections bankConnections;
  private final PasswordResetTokenRepository resetTokens;
  private final MonthlyIncomeService monthlyIncome;
  private final ProfileImageCleanupJobs cleanup;
  private final CategorizationRuleRepository rules;
  private final RuleApplicationRepository ruleApplications;
  private final PendingClassificationHandoffRepository pendingChoices;

  public JpaAccountDeletion(
      UserRepository users,
      TransactionRepository transactions,
      BudgetRepository budgets,
      RemoveOwnerBankConnections bankConnections,
      PasswordResetTokenRepository resetTokens,
      MonthlyIncomeService monthlyIncome,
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
    this.cleanup = cleanup;
    this.rules = rules;
    this.ruleApplications = ruleApplications;
    this.pendingChoices = pendingChoices;
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Optional<LockedAccount> lock(String ownerId) {
    return users.findByIdForUpdate(ownerId).map(Deletion::new);
  }

  private final class Deletion implements LockedAccount {
    private final User user;

    private Deletion(User user) {
      this.user = user;
    }

    @Override
    public void enqueueRemoteCleanup() {
      bankConnections.enqueueRevocations(user.getId());
      cleanup.enqueue(user.getProfilePicPublicId());
    }

    @Override
    public void removeOwnedData() {
      String ownerId = user.getId();
      pendingChoices.deleteByUser_Id(ownerId);
      ruleApplications.deleteByUser_Id(ownerId);
      rules.deleteByUser_Id(ownerId);
      transactions.deleteByUser_Id(ownerId);
      budgets.deleteByUser_Id(ownerId);
      resetTokens.deleteByUser_Id(ownerId);
      bankConnections.removeConnections(ownerId);
      monthlyIncome.deleteByUserId(ownerId);
    }

    @Override
    public void removeAccount() {
      users.delete(user);
    }
  }
}
