package com.fintechapp.fintech_api.banking.application;

import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed;
import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed.Page;
import com.fintechapp.fintech_api.banking.application.ports.SyncSequenceStore;
import com.fintechapp.fintech_api.banking.application.ports.ProviderFailure;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.domain.SyncCheckpoint;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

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
    private final Set<SyncCheckpoint> continuations = new HashSet<>();

    public void restart() {
      pages.clear();
      continuations.clear();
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
    if (page.hasMore()
        && (page.next() == null
            || page.next().value() == null
            || page.next().value().isBlank()
            || Objects.equals(attempt.start, page.next())
            || !attempt.continuations.add(page.next()))) {
      throw new ProviderFailure(
          ProviderFailure.Kind.RETRYABLE, "INVALID_PAGE_PROGRESS", "Bank sync cursor did not advance.");
    }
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
