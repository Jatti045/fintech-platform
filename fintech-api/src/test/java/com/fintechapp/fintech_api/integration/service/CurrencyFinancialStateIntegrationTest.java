package com.fintechapp.fintech_api.integration.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

import com.fintechapp.fintech_api.currencyupdate.infrastructure.TransactionalCurrencyUpdate;
import com.fintechapp.fintech_api.currencyupdate.infrastructure.web.StandaloneCurrencyController;
import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.dto.budget.ApplySuggestionsRequest;
import com.fintechapp.fintech_api.dto.budget.CreateBudgetRequest;
import com.fintechapp.fintech_api.dto.transaction.CreateTransactionRequest;
import com.fintechapp.fintech_api.dto.user.UpdateCurrencyRequest;
import com.fintechapp.fintech_api.integration.support.BaseIntegrationTest;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.service.BudgetService;
import com.fintechapp.fintech_api.service.FinancialCacheInvalidator;
import com.fintechapp.fintech_api.service.MonthlyIncomeService;
import com.fintechapp.fintech_api.service.TransactionService;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

// Two concurrent writers plus the independent PostgreSQL lock observer.
@TestPropertySource(properties = "spring.datasource.hikari.maximum-pool-size=3")
class CurrencyFinancialStateIntegrationTest extends BaseIntegrationTest {
  // Cache transport is outside this regression; all financial DB operations and locks are real.
  @MockitoBean private FinancialCacheInvalidator cacheInvalidator;
  @Autowired private StandaloneCurrencyController currency;
  @Autowired private TransactionalCurrencyUpdate currencyUpdate;
  @Autowired private TransactionService transactions;
  @Autowired private BudgetService budgets;
  @Autowired private MonthlyIncomeService income;
  @Autowired private PlatformTransactionManager transactionManager;
  @Autowired private JdbcTemplate jdbc;

  @Test
  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  void directCurrencyOperationRollsBackOnFailureAfterTheWrite() {
    User user = user();
    try {
      org.mockito.Mockito.doThrow(new IllegalStateException("synthetic post-write failure"))
          .when(cacheInvalidator).evictFinancialDataAfterCommit(user.getId());

      assertThrows(IllegalStateException.class, () -> currencyUpdate.execute(user.getId(), "CAD"));
      assertEquals("USD", userRepository.findById(user.getId()).orElseThrow().getCurrency());
    } finally {
      userRepository.deleteById(user.getId());
    }
  }

  enum FinancialState {
    TRANSACTION,
    BUDGET,
    INCOME,
    INCOME_ENDPOINT,
    SUGGESTED_BUDGET
  }

  private User user() {
    return createUser(
        "currency-" + UUID.randomUUID() + "@example.com", "Password123!", "CurrencyTest");
  }

  private AuthenticatedUser auth(User user) {
    return new AuthenticatedUser(user.getId(), user.getEmail(), 0L);
  }

  private void write(User user, FinancialState state) {
    switch (state) {
      case TRANSACTION ->
          transactions.createTransaction(
              auth(user),
              new CreateTransactionRequest(
                  "Payroll",
                  9,
                  2026,
                  "2026-10-15T00:00:00Z",
                  "Salary",
                  "INCOME",
                  100d,
                  null,
                  null,
                  "USD",
                  "USD",
                  100d));
      case BUDGET ->
          budgets.createBudget(auth(user), new CreateBudgetRequest("Food", 500d, 9, 2026));
      case INCOME -> income.upsertForMonth(user, 2026, 9, 1000d);
      case INCOME_ENDPOINT -> updateIncomeThroughHttp(user);
      case SUGGESTED_BUDGET ->
          budgets.applyBudgetSuggestions(
              auth(user),
              new ApplySuggestionsRequest(
                  9, 2026, List.of(new ApplySuggestionsRequest.Item("Food", 500d))));
    }
  }

  private void updateIncomeThroughHttp(User user) {
    try {
      mockMvc
          .perform(
              org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
                      "/api/users/me/monthly-income")
                  .header(authHeaderName(), authHeader(user))
                  .contentType(json())
                  .content("{\"monthlyIncome\":1000,\"month\":9,\"year\":2026}"))
          .andExpect(
              org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk());
    } catch (Exception exception) {
      throw new AssertionError(exception);
    }
  }

  @Test
  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  void coldFxWaitDoesNotHoldWriterLockAndRevalidatesCurrency() throws Exception {
    User user = user();
    var waiting = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    var builder =
        org.springframework.web.client.RestClient.builder()
            .baseUrl("https://rates.example.invalid");
    var server = org.springframework.test.web.client.MockRestServiceServer.bindTo(builder).build();
    server
        .expect(
            org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo(
                "https://rates.example.invalid/v4/latest/EUR"))
        .andRespond(request -> {
          assertFalse(
              org.springframework.transaction.support.TransactionSynchronizationManager
                  .isActualTransactionActive());
          waiting.countDown();
          try {
            assertTrue(release.await(10, TimeUnit.SECONDS));
          } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new AssertionError(ex);
          }
          return org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess(
                  "{\"rates\":{\"USD\":1.25}}", org.springframework.http.MediaType.APPLICATION_JSON)
              .createResponse(request);
        });
    var realRates =
        new com.fintechapp.fintech_api.service.CurrencyConversionService(builder.build(), 3600);
    when(currencyConversionService.convert(
            org.mockito.ArgumentMatchers.anyDouble(),
            org.mockito.ArgumentMatchers.anyString(),
            org.mockito.ArgumentMatchers.anyString()))
        .thenAnswer(call ->
            realRates.convert(call.getArgument(0), call.getArgument(1), call.getArgument(2)));
    var pool = Executors.newFixedThreadPool(2);
    try {
      var writing =
          pool.submit(() ->
              transactions.createTransaction(
                  auth(user),
                  new CreateTransactionRequest(
                      "Payroll",
                      9,
                      2026,
                      "2026-10-15T00:00:00Z",
                      "Salary",
                      "INCOME",
                      100d,
                      null,
                      null,
                      "USD",
                      "EUR",
                      100d)));
      assertTrue(waiting.await(5, TimeUnit.SECONDS));
      assertEquals(
          "EUR",
          pool.submit(() -> currency.updateCurrency(auth(user), new UpdateCurrencyRequest("EUR")))
              .get(5, TimeUnit.SECONDS)
              .data()
              .currency());
      release.countDown();
      var created = writing.get(5, TimeUnit.SECONDS).data().transaction();
      assertEquals("EUR", created.baseCurrency());
      assertEquals(100d, created.amount());
      server.verify();
    } finally {
      release.countDown();
      pool.shutdownNow();
      new TransactionTemplate(transactionManager)
          .executeWithoutResult(status -> {
            transactionRepository.deleteByUser_Id(user.getId());
            userRepository.deleteById(user.getId());
          });
    }
  }

  @Test
  void noFinancialDataAllowsChange() {
    User user = user();
    assertEquals(
        "CAD",
        currency.updateCurrency(auth(user), new UpdateCurrencyRequest("cad")).data().currency());
  }

  @ParameterizedTest
  @EnumSource(
      value = FinancialState.class,
      names = "INCOME_ENDPOINT",
      mode = EnumSource.Mode.EXCLUDE)
  void anyMonetaryStatePreventsRelabelingButSameCurrencyIsANoop(FinancialState state) {
    User user = user();
    write(user, state);
    ResponseStatusException error =
        assertThrows(
            ResponseStatusException.class,
            () -> currency.updateCurrency(auth(user), new UpdateCurrencyRequest("CAD")));
    assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    assertTrue(error.getReason().contains("financial data"));
    assertEquals("USD", userRepository.findById(user.getId()).orElseThrow().getCurrency());
    assertEquals(
        "USD",
        currency.updateCurrency(auth(user), new UpdateCurrencyRequest("usd")).data().currency());
  }

  @Test
  void zeroMonetaryRowsStillPreventCurrencyChange() {
    User user = user();
    createMonthlyIncome(user, Instant.parse("2026-10-01T00:00:00Z"), 0);
    assertThrows(
        ResponseStatusException.class,
        () -> currency.updateCurrency(auth(user), new UpdateCurrencyRequest("CAD")));
    User other = user();
    createBudget(other, "Food", 0, Instant.parse("2026-10-01T00:00:00Z"));
    assertThrows(
        ResponseStatusException.class,
        () -> currency.updateCurrency(auth(other), new UpdateCurrencyRequest("CAD")));
  }

  @ParameterizedTest
  @CsvSource({
    "TRANSACTION,false",
    "TRANSACTION,true",
    "BUDGET,false",
    "BUDGET,true",
    "INCOME,false",
    "INCOME,true",
    "INCOME_ENDPOINT,false",
    "INCOME_ENDPOINT,true",
    "SUGGESTED_BUDGET,false",
    "SUGGESTED_BUDGET,true"
  })
  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  void firstFinancialWriteAndCurrencyChangeSerialize(FinancialState state, boolean currencyFirst)
      throws Exception {
    var tx = new TransactionTemplate(transactionManager);
    User user = tx.execute(status -> user());
    when(currencyConversionService.convert(100d, "USD", "CAD")).thenReturn(135d);
    var pool = Executors.newFixedThreadPool(2);
    var firstHasWritten = new CountDownLatch(1);
    var releaseFirst = new CountDownLatch(1);
    var secondStarted = new CountDownLatch(1);
    var secondPid = new AtomicInteger();
    try {
      var first =
          pool.submit(() ->
              tx.execute(status -> {
                if (currencyFirst)
                  currency.updateCurrency(auth(user), new UpdateCurrencyRequest("CAD"));
                else write(user, state);
                firstHasWritten.countDown();
                await(releaseFirst);
                return null;
              }));
      assertTrue(firstHasWritten.await(10, TimeUnit.SECONDS));
      var second =
          pool.submit(() -> {
            try {
              tx.executeWithoutResult(status -> {
                secondPid.set(jdbc.queryForObject("select pg_backend_pid()", Integer.class));
                secondStarted.countDown();
                if (currencyFirst) write(user, state);
                else currency.updateCurrency(auth(user), new UpdateCurrencyRequest("CAD"));
              });
              return true;
            } catch (ResponseStatusException error) {
              assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
              return false;
            }
          });
      assertTrue(secondStarted.await(10, TimeUnit.SECONDS));
      // Observe an actual PostgreSQL lock wait before releasing the first
      // transaction. This test does not infer contention from a timing delay.
      long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
      boolean blocked = false;
      while (System.nanoTime() < deadline && !second.isDone()) {
        blocked =
            Boolean.TRUE.equals(
                jdbc.queryForObject(
                    "select cardinality(pg_blocking_pids(?)) > 0", Boolean.class, secondPid.get()));
        if (blocked) break;
        Thread.sleep(10);
      }
      assertTrue(
          blocked, "Financial writes and currency changes must contend on the same user row");
      releaseFirst.countDown();
      first.get(10, TimeUnit.SECONDS);
      assertEquals(currencyFirst, second.get(10, TimeUnit.SECONDS));
      tx.executeWithoutResult(status -> {
        String expectedCurrency = currencyFirst ? "CAD" : "USD";
        assertEquals(
            expectedCurrency, userRepository.findById(user.getId()).orElseThrow().getCurrency());
        if (state == FinancialState.TRANSACTION) {
          var rows = transactionRepository.findByUser_IdOrderByDateDesc(user.getId());
          assertEquals(1, rows.size());
          assertEquals(expectedCurrency, rows.get(0).getBaseCurrency());
          assertEquals(currencyFirst ? 135d : 100d, rows.get(0).getAmount());
        } else if (state == FinancialState.INCOME || state == FinancialState.INCOME_ENDPOINT) {
          assertTrue(userMonthlyIncomeRepository.existsByUser_Id(user.getId()));
        } else {
          assertTrue(budgetRepository.existsByUser_Id(user.getId()));
        }
      });
    } finally {
      releaseFirst.countDown();
      pool.shutdownNow();
      assertTrue(pool.awaitTermination(10, TimeUnit.SECONDS));
      tx.executeWithoutResult(status -> {
        transactionRepository.deleteByUser_Id(user.getId());
        budgetRepository.deleteByUser_Id(user.getId());
        userMonthlyIncomeRepository.deleteByUser_Id(user.getId());
        userRepository.deleteById(user.getId());
      });
    }
  }

  private static void await(CountDownLatch latch) {
    try {
      assertTrue(latch.await(15, TimeUnit.SECONDS), "Timed out waiting for race coordination");
    } catch (InterruptedException error) {
      Thread.currentThread().interrupt();
      throw new AssertionError(error);
    }
  }
}
