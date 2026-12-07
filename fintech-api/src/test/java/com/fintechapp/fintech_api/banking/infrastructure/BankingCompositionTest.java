package com.fintechapp.fintech_api.banking.infrastructure;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.fintechapp.fintech_api.banking.adapters.persistence.JdbcPlaidRevocationJobs;
import com.fintechapp.fintech_api.banking.adapters.persistence.JdbcPlaidSyncJobs;
import com.fintechapp.fintech_api.banking.adapters.persistence.JpaSyncConnectionState;
import com.fintechapp.fintech_api.banking.adapters.persistence.PlaidSyncLeaseStore;
import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidBankGateway;
import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidCategoryFormatter;
import com.fintechapp.fintech_api.banking.application.api.BankConnections;
import com.fintechapp.fintech_api.banking.application.api.RemoveOwnerBankConnections;
import com.fintechapp.fintech_api.banking.application.ports.BankLinkGateway;
import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionStore;
import com.fintechapp.fintech_api.banking.application.ports.SyncLeaseStore;
import com.fintechapp.fintech_api.banking.infrastructure.configuration.BankingConfiguration;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.InternalTransferReconciliationService;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.PlaidTransactionIngestService;
import com.fintechapp.fintech_api.banking.infrastructure.sync.PlaidRevocationWorker;
import com.fintechapp.fintech_api.banking.infrastructure.sync.PlaidSyncJobWorker;
import com.fintechapp.fintech_api.banking.infrastructure.sync.PlaidSyncLeaseCoordinator;
import com.fintechapp.fintech_api.banking.infrastructure.sync.PlaidSyncRunner;
import com.fintechapp.fintech_api.banking.infrastructure.web.PlaidController;
import com.fintechapp.fintech_api.banking.infrastructure.web.PlaidWebhookEventAdapter;
import com.fintechapp.fintech_api.config.PlaidConfig.PlaidSettings;
import com.fintechapp.fintech_api.repository.FailedWebhookRepository;
import com.fintechapp.fintech_api.repository.PlaidItemRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.service.EncryptionService;
import com.fintechapp.fintech_api.service.FinancialCacheInvalidator;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.aop.support.AopUtils;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.TaskExecutor;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

class BankingCompositionTest {
  @Configuration(proxyBeanMethods = false)
  @EnableTransactionManagement(proxyTargetClass = true)
  static class Transactions {}

  @Test
  void productionGraphSelectsPlaidAndProxiesTheDurableAdapters() {
    try (var context = new AnnotationConfigApplicationContext()) {
      var client = RestClient.builder().baseUrl("https://sandbox.plaid.com");
      var server = MockRestServiceServer.bindTo(client).build();
      server
          .expect(requestTo("https://sandbox.plaid.com/link/token/create"))
          .andRespond(
              withSuccess("{\"link_token\":\"test-link-token\"}", MediaType.APPLICATION_JSON));
      context.registerBean("plaidRestClient", RestClient.class, client::build);
      context.registerBean("plaidWebhookKeyClient", RestClient.class, client::build);
      context.registerBean("plaidSyncWorkerExecutor", TaskExecutor.class, () -> Runnable::run);
      context.registerBean("plaidRevocationExecutor", TaskExecutor.class, () -> Runnable::run);
      context.registerBean(
          PlaidSettings.class,
          () ->
              new PlaidSettings(
                  "fixture-client",
                  "fixture-secret",
                  "https://sandbox.plaid.com",
                  "https://example.com/webhook",
                  List.of("CA"),
                  "en",
                  null));
      context.registerBean(ObjectMapper.class, () -> new ObjectMapper());
      registerMock(context, PlaidItemRepository.class);
      registerMock(context, UserRepository.class);
      registerMock(context, FailedWebhookRepository.class);
      registerMock(context, JdbcTemplate.class);
      registerMock(context, PlatformTransactionManager.class);
      registerMock(context, EncryptionService.class);
      registerMock(context, FinancialCacheInvalidator.class);
      registerMock(context, InternalTransferReconciliationService.class);
      registerMock(context, PlaidTransactionIngestService.class);
      context.register(
          Transactions.class,
          BankingConfiguration.class,
          PlaidCategoryFormatter.class,
          JdbcPlaidSyncJobs.class,
          PlaidSyncLeaseStore.class,
          JpaSyncConnectionState.class,
          JdbcPlaidRevocationJobs.class,
          PlaidSyncLeaseCoordinator.class,
          PlaidSyncRunner.class,
          PlaidSyncJobWorker.class,
          PlaidRevocationWorker.class,
          PlaidWebhookEventAdapter.class,
          PlaidController.class);
      context.refresh();

      assertInstanceOf(PlaidBankGateway.class, context.getBean(BankLinkGateway.class));
      assertSame(
          context.getBean(BankLinkGateway.class), context.getBean(BankTransactionFeed.class));
      assertSame(
          context.getBean(ConnectionStore.class),
          context.getBean(RemoveOwnerBankConnections.class));
      assertTrue(AopUtils.isAopProxy(context.getBean(ConnectionStore.class)));
      assertTrue(AopUtils.isAopProxy(context.getBean(SyncLeaseStore.class)));
      assertNotNull(context.getBean(PlaidController.class));
      assertNotNull(context.getBean(PlaidSyncJobWorker.class));
      assertNotNull(context.getBean(PlaidRevocationWorker.class));
      assertEquals(
          "test-link-token", context.getBean(BankConnections.class).startLink("owner").token());
      server.verify();
    }
  }

  private static <T> void registerMock(AnnotationConfigApplicationContext context, Class<T> type) {
    context.registerBean(type, () -> mock(type));
  }
}
