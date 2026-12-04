package com.fintechapp.fintech_api.banking.application.ports;

import com.fintechapp.fintech_api.banking.domain.BankCredential;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.domain.SyncCheckpoint;
import java.util.List;
import java.util.Map;

public interface BankTransactionFeed {
  Page fetch(BankReference connection, BankCredential credential, SyncCheckpoint checkpoint);

  record Page(
      List<ImportedTransaction> added,
      List<ImportedTransaction> modified,
      List<BankReference> removed,
      Map<BankReference, AccountKind> accounts,
      SyncCheckpoint next,
      boolean hasMore) {}
}
