package com.fintechapp.fintech_api.ledger.infrastructure.configuration;

import com.fintechapp.fintech_api.ledger.adapters.query.LedgerTools;
import com.fintechapp.fintech_api.ledger.adapters.query.TransactionLedgerReader;
import com.fintechapp.fintech_api.ledger.application.ApplyImportReview;
import com.fintechapp.fintech_api.ledger.infrastructure.LedgerImportReview;
import com.fintechapp.fintech_api.repository.TransactionRepository;
import com.fintechapp.fintech_api.service.TransactionService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

@Configuration(proxyBeanMethods = false)
public class LedgerQueryConfiguration {
  @Bean
  TransactionLedgerReader transactionLedgerReader(TransactionRepository transactions) {
    // Use the same wire projection for reads and writes during the legacy write migration.
    return new TransactionLedgerReader(transactions, TransactionService::toItem);
  }

  @Bean
  LedgerTools ledgerTools(JdbcTemplate jdbc) {
    return new LedgerTools(jdbc);
  }

  @Bean
  LedgerImportReview ledgerImportReview(LedgerTools tools, TransactionService writes) {
    return new LedgerImportReview(new ApplyImportReview(tools), writes);
  }
}
