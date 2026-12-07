package com.fintechapp.fintech_api.banking.infrastructure.configuration;

import com.fintechapp.fintech_api.banking.adapters.persistence.JdbcBankConnectionStore;
import com.fintechapp.fintech_api.banking.adapters.persistence.JdbcSyncSequenceStore;
import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidBankGateway;
import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidCategoryFormatter;
import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidRevocationAdapter;
import com.fintechapp.fintech_api.banking.application.ApplyBankEvent;
import com.fintechapp.fintech_api.banking.application.BankSyncSequence;
import com.fintechapp.fintech_api.banking.application.ExecuteSyncJob;
import com.fintechapp.fintech_api.banking.application.ManageBankConnections;
import com.fintechapp.fintech_api.banking.application.api.BankConnections;
import com.fintechapp.fintech_api.banking.application.api.HandleBankEvent;
import com.fintechapp.fintech_api.banking.application.api.ProcessSyncJob;
import com.fintechapp.fintech_api.banking.application.api.RunBankSync;
import com.fintechapp.fintech_api.banking.application.ports.BankLinkGateway;
import com.fintechapp.fintech_api.banking.application.ports.BankRevocationGateway;
import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionHealthStore;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionStore;
import com.fintechapp.fintech_api.banking.application.ports.RevocationJobs;
import com.fintechapp.fintech_api.banking.application.ports.SyncJobs;
import com.fintechapp.fintech_api.banking.application.ports.SyncSequenceStore;
import com.fintechapp.fintech_api.banking.domain.ConnectionAccess;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.InternalTransferReconciliationService;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.PlaidTransactionIngestService;
import com.fintechapp.fintech_api.banking.infrastructure.sync.PlaidSyncPageBridge;
import com.fintechapp.fintech_api.banking.infrastructure.sync.SpringSyncFailurePolicy;
import com.fintechapp.fintech_api.banking.infrastructure.web.PlaidWebhookVerificationService;
import com.fintechapp.fintech_api.config.PlaidConfig.PlaidSettings;
import com.fintechapp.fintech_api.repository.PlaidItemRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.service.EncryptionService;
import com.fintechapp.fintech_api.service.FinancialCacheInvalidator;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;

@Configuration
public class BankingConfiguration {
  @Bean
  PlaidBankGateway.Settings plaidTransportSettings(PlaidSettings settings) {
    return new PlaidBankGateway.Settings(
        settings.clientId(),
        settings.secret(),
        settings.countryCodes(),
        settings.language(),
        settings.webhookUrl());
  }

  @Bean
  PlaidBankGateway plaidBankGateway(
      @Qualifier("plaidRestClient") RestClient client,
      PlaidBankGateway.Settings settings,
      PlaidCategoryFormatter categories) {
    return new PlaidBankGateway(client, settings, categories);
  }

  @Bean
  PlaidWebhookVerificationService plaidWebhookVerification(
      @Qualifier("plaidWebhookKeyClient") RestClient client, PlaidBankGateway.Settings settings) {
    return new PlaidWebhookVerificationService(client, settings);
  }

  @Bean
  ConnectionAccess bankConnectionAccess(PlaidSettings settings) {
    return new ConnectionAccess(
        "https://sandbox.plaid.com".equals(settings.baseUrl()), settings.liveOwnerUserId());
  }

  @Bean
  JdbcBankConnectionStore bankConnectionStore(
      EncryptionService encryption,
      PlaidItemRepository items,
      UserRepository users,
      SyncJobs jobs,
      RevocationJobs revocations,
      InternalTransferReconciliationService transfers,
      JdbcTemplate jdbc,
      PlatformTransactionManager manager) {
    return new JdbcBankConnectionStore(
        encryption, items, users, jobs, revocations, transfers, jdbc, manager);
  }

  @Bean
  BankConnections bankConnections(
      BankLinkGateway gateway, ConnectionStore store, ConnectionAccess access) {
    return new ManageBankConnections(gateway, store, access);
  }

  @Bean
  SyncSequenceStore syncSequenceStore(
      EncryptionService encryption,
      PlaidItemRepository items,
      UserRepository users,
      PlaidTransactionIngestService ingest,
      FinancialCacheInvalidator cache,
      InternalTransferReconciliationService transfers,
      PlatformTransactionManager manager) {
    return new JdbcSyncSequenceStore(
        encryption, items, users, ingest, cache, transfers, new TransactionTemplate(manager));
  }

  @Bean
  PlaidSyncPageBridge plaidSyncSequence(BankTransactionFeed feed, SyncSequenceStore store) {
    return new PlaidSyncPageBridge(new BankSyncSequence(feed, store));
  }

  @Bean
  HandleBankEvent bankEvents(ConnectionHealthStore connections, SyncJobs jobs) {
    return new ApplyBankEvent(connections, jobs);
  }

  @Bean
  BankRevocationGateway revocationGateway(
      @Qualifier("plaidRestClient") RestClient client, PlaidBankGateway.Settings settings) {
    return new PlaidRevocationAdapter(client, settings);
  }

  @Bean
  ProcessSyncJob processBankSyncJob(SyncJobs jobs, RunBankSync sync) {
    return new ExecuteSyncJob(jobs, sync, new SpringSyncFailurePolicy());
  }
}
