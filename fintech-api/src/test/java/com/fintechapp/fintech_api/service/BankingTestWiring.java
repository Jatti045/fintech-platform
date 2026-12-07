package com.fintechapp.fintech_api.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;

import com.fintechapp.fintech_api.banking.adapters.persistence.JdbcSyncSequenceStore;
import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidBankGateway;
import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidCategoryFormatter;
import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidRevocationAdapter;
import com.fintechapp.fintech_api.banking.application.BankSyncSequence;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.InternalTransferReconciliationService;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.PlaidTransactionIngestService;
import com.fintechapp.fintech_api.banking.infrastructure.sync.PlaidSyncPageBridge;
import com.fintechapp.fintech_api.config.PlaidConfig.PlaidSettings;
import com.fintechapp.fintech_api.repository.PlaidItemRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import java.util.Optional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;

public final class BankingTestWiring {
  private BankingTestWiring() {}

  public static PlaidBankGateway gateway(RestClient client, PlaidSettings settings) {
    return new PlaidBankGateway(client, transport(settings), new PlaidCategoryFormatter());
  }

  public static PlaidRevocationAdapter revocation(RestClient client, PlaidSettings settings) {
    return new PlaidRevocationAdapter(client, transport(settings));
  }

  private static PlaidBankGateway.Settings transport(PlaidSettings settings) {
    return new PlaidBankGateway.Settings(
        settings.clientId(),
        settings.secret(),
        settings.countryCodes(),
        settings.language(),
        settings.webhookUrl());
  }

  public static PlaidSyncPageBridge sequence(
      RestClient client,
      PlaidSettings settings,
      EncryptionService encryption,
      PlaidItemRepository items,
      UserRepository users,
      PlaidTransactionIngestService ingest,
      FinancialCacheInvalidator cache,
      InternalTransferReconciliationService transfers,
      Optional<PlatformTransactionManager> manager) {
    return new PlaidSyncPageBridge(
        new BankSyncSequence(
            gateway(client, settings),
            new JdbcSyncSequenceStore(
                encryption,
                items,
                users,
                ingest,
                cache,
                transfers,
                new TransactionTemplate(manager.orElseGet(BankingTestWiring::testTransactionManager)))));
  }

  // Unit tests with repository doubles still go through the transaction callback.
  private static PlatformTransactionManager testTransactionManager() {
    PlatformTransactionManager manager = mock(PlatformTransactionManager.class);
    lenient()
        .when(manager.getTransaction(any()))
        .thenAnswer(invocation -> new SimpleTransactionStatus());
    return manager;
  }
}
