package com.fintechapp.fintech_api.banking.application;

import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed;
import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed.Page;
import com.fintechapp.fintech_api.banking.application.ports.SyncSequenceStore;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.domain.SyncCheckpoint;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class BankSyncSequence {
  private final BankTransactionFeed feed;
  private final SyncSequenceStore store;

  public BankSyncSequence(BankTransactionFeed feed, SyncSequenceStore store) {
    this.feed = feed;
    this.store = store;
  }

  /** Mutable state confined to one worker and discarded on failure. */
  public static final class Attempt {
    private boolean initialized;
    private SyncCheckpoint start;
    private SyncCheckpoint progress;
    private final List<Page> pages = new ArrayList<>();

    public void restart() {
      pages.clear();
      progress = start;
    }
  }

  public record Result(SyncCheckpoint checkpoint, boolean hasMore) {}

  public Result stage(BankReference reference, String lease, Attempt attempt) {
    var connection = store.load(reference);
    if (!attempt.initialized) {
      attempt.start = connection.checkpoint();
      attempt.progress = attempt.start;
      attempt.initialized = true;
    }
    var page = feed.fetch(connection.reference(), connection.credential(), attempt.progress);
    attempt.pages.add(page);
    attempt.progress = page.next();
    if (!page.hasMore()) {
      Map<BankReference, AccountKind> accounts = new HashMap<>();
      attempt.pages.forEach(staged -> accounts.putAll(staged.accounts()));
      store.commit(
          connection,
          lease,
          attempt.start,
          attempt.progress,
          List.copyOf(attempt.pages),
          Map.copyOf(accounts));
    }
    return new Result(attempt.progress, page.hasMore());
  }
}
