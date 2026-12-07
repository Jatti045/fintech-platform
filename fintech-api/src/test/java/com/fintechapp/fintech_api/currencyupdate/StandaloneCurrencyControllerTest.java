package com.fintechapp.fintech_api.currencyupdate;

import static com.fintechapp.fintech_api.support.UserFixtures.userWithId;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fintechapp.fintech_api.currencyupdate.adapters.persistence.JpaCurrencyAccountStore;
import com.fintechapp.fintech_api.currencyupdate.application.ChangeAccountCurrency;
import com.fintechapp.fintech_api.currencyupdate.infrastructure.TransactionalCurrencyUpdate;
import com.fintechapp.fintech_api.currencyupdate.infrastructure.web.StandaloneCurrencyController;
import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.dto.user.UpdateCurrencyRequest;
import com.fintechapp.fintech_api.dto.user.UserDataResponse;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.repository.BudgetRepository;
import com.fintechapp.fintech_api.repository.TransactionRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.service.FinancialCacheInvalidator;
import com.fintechapp.fintech_api.service.IncomeCalculationService;
import com.fintechapp.fintech_api.service.MonthlyIncomeService;
import java.time.Clock;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class StandaloneCurrencyControllerTest {

  @Mock private UserRepository userRepository;

  @Mock private TransactionRepository transactionRepository;

  @Mock private BudgetRepository budgetRepository;

  @Mock private MonthlyIncomeService monthlyIncomeService;
  @Mock private IncomeCalculationService incomeCalculationService;
  @Mock private FinancialCacheInvalidator cacheInvalidator;
  private StandaloneCurrencyController controller;

  private final AuthenticatedUser authUser =
      new AuthenticatedUser("user-1", "test@example.com", 1234567890L);
  private User user;

  @BeforeEach
  void setUp() {
    var useCase =
        new ChangeAccountCurrency(
            new JpaCurrencyAccountStore(
                userRepository, transactionRepository, budgetRepository,
                monthlyIncomeService, incomeCalculationService),
            owner -> {
              cacheInvalidator.evictFinancialSummaryRegion(owner);
              cacheInvalidator.evictRecurringPayments(owner);
            },
            Clock.systemUTC());
    controller = new StandaloneCurrencyController(new TransactionalCurrencyUpdate(useCase));

    user = userWithId("user-1");
    user.changeBaseCurrency("USD");
  }

  @Test
  void updateCurrency_success_whenNoFinancialData_updatesCurrencyAndEvictsCaches() {
    when(userRepository.findByIdForUpdate("user-1")).thenReturn(Optional.of(user));
    when(transactionRepository.existsByUser_Id("user-1")).thenReturn(false);
    when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

    UserDataResponse response =
        controller.updateCurrency(authUser, new UpdateCurrencyRequest("eur"));

    assertNotNull(response);
    assertEquals("EUR", response.data().currency());
    assertEquals("EUR", user.getCurrency());
    var order =
        inOrder(userRepository, transactionRepository, budgetRepository, monthlyIncomeService);
    order.verify(userRepository).findByIdForUpdate("user-1");
    order.verify(transactionRepository).existsByUser_Id("user-1");
    order.verify(budgetRepository).existsByUser_Id("user-1");
    order.verify(monthlyIncomeService).existsForUser("user-1");
    order.verify(userRepository).save(user);
    verify(cacheInvalidator).evictFinancialSummaryRegion("user-1");
    verify(cacheInvalidator).evictRecurringPayments("user-1");
  }

  @Test
  void updateCurrency_throwsBadRequest_whenTransactionsExist() {
    when(userRepository.findByIdForUpdate("user-1")).thenReturn(Optional.of(user));
    when(transactionRepository.existsByUser_Id("user-1")).thenReturn(true);

    ResponseStatusException exception =
        assertThrows(
            ResponseStatusException.class,
            () -> controller.updateCurrency(authUser, new UpdateCurrencyRequest("EUR")));

    assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    assertEquals(
        "Cannot change currency after financial data exists (transactions, budgets, or monthly"
            + " income).",
        exception.getReason());
    verify(userRepository, never()).save(any());
    verify(cacheInvalidator, never()).evictFinancialSummaryRegion(any());
    verify(cacheInvalidator, never()).evictRecurringPayments(any());
  }

  @Test
  void updateCurrency_success_whenSameCurrencyEvenIfTransactionsExist() {
    when(userRepository.findByIdForUpdate("user-1")).thenReturn(Optional.of(user));

    UserDataResponse response =
        controller.updateCurrency(authUser, new UpdateCurrencyRequest("USD"));

    assertNotNull(response);
    assertEquals("USD", response.data().currency());
    verify(transactionRepository, never()).existsByUser_Id(any());
    verify(budgetRepository, never()).existsByUser_Id(any());
    verify(monthlyIncomeService, never()).existsForUser(any());
    verify(userRepository, never()).save(any());
    verify(cacheInvalidator, never()).evictFinancialSummaryRegion(any());
  }

  @Test
  void updateCurrency_throwsBadRequest_whenCurrencyCodeInvalid() {
    when(userRepository.findByIdForUpdate("user-1")).thenReturn(Optional.of(user));

    ResponseStatusException exception =
        assertThrows(
            ResponseStatusException.class,
            () -> controller.updateCurrency(authUser, new UpdateCurrencyRequest("US")));

    assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    assertEquals("Invalid currency code", exception.getReason());
  }

  @Test
  void updateCurrency_throwsBadRequest_whenCurrencyBlank() {
    when(userRepository.findByIdForUpdate("user-1")).thenReturn(Optional.of(user));

    ResponseStatusException exception =
        assertThrows(
            ResponseStatusException.class,
            () -> controller.updateCurrency(authUser, new UpdateCurrencyRequest("   ")));

    assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    assertEquals("Currency code is required.", exception.getReason());
  }

  @Test
  void updateCurrency_throwsBadRequest_whenBudgetExistsWithoutTransactions() {
    when(userRepository.findByIdForUpdate("user-1")).thenReturn(Optional.of(user));
    when(budgetRepository.existsByUser_Id("user-1")).thenReturn(true);
    assertThrows(
        ResponseStatusException.class,
        () -> controller.updateCurrency(authUser, new UpdateCurrencyRequest("CAD")));
    assertEquals("USD", user.getCurrency());
    verify(userRepository, never()).save(any());
  }

  @Test
  void updateCurrency_throwsBadRequest_whenMonthlyIncomeExistsWithoutTransactions() {
    when(userRepository.findByIdForUpdate("user-1")).thenReturn(Optional.of(user));
    when(monthlyIncomeService.existsForUser("user-1")).thenReturn(true);
    assertThrows(
        ResponseStatusException.class,
        () -> controller.updateCurrency(authUser, new UpdateCurrencyRequest("CAD")));
    assertEquals("USD", user.getCurrency());
    verify(userRepository, never()).save(any());
  }
}
