package com.fintechapp.fintech_api.banking.application.ports;

import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed.Page;
import com.fintechapp.fintech_api.banking.domain.BankCredential;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.domain.SyncCheckpoint;
import java.util.List;
import java.util.Map;

public interface SyncSequenceStore {
  record Connection(
      String localId,
      String ownerId,
      BankReference reference,
      BankCredential credential,
      SyncCheckpoint checkpoint) {}

  Connection load(BankReference reference);

  /**
   * Apply all pages and advance the checkpoint atomically after fencing connection ownership,
   * checkpoint and the unexpired lease. On failure no page or checkpoint becomes durable.
   */
  void commit(
      Connection connection,
      String lease,
      SyncCheckpoint start,
      SyncCheckpoint next,
      List<Page> pages,
      Map<BankReference, AccountKind> accounts);
}
