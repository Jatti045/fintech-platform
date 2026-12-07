package com.fintechapp.fintech_api.banking.application;

import static org.junit.jupiter.api.Assertions.*;

import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed;
import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed.Page;
import com.fintechapp.fintech_api.banking.application.ports.ProviderFailure;
import com.fintechapp.fintech_api.banking.application.ports.SyncSequenceStore;
import com.fintechapp.fintech_api.banking.domain.BankCredential;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.Evidence;
import com.fintechapp.fintech_api.banking.domain.SyncCheckpoint;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class BankSyncSequenceTest {
  private static final BankReference CONNECTION = new BankReference("another-bank", "connection");
  private static final BankReference CARD = new BankReference("another-bank", "card");
  private static final BankReference PENDING = new BankReference("another-bank", "pending");
  private static final BankReference POSTED = new BankReference("another-bank", "posted");
  private static final SyncCheckpoint START = new SyncCheckpoint("opaque:¦start");
  private static final SyncCheckpoint MIDDLE = new SyncCheckpoint("opaque:¦middle");
  private static final SyncCheckpoint END = new SyncCheckpoint("opaque:¦end");

  @Test
  void aDifferentProviderImportsOneSequenceAndOnlyThenAdvancesItsCheckpoint() {
    var ledger = new MemoryLedger();
    var pending = transaction(PENDING, null, true);
    var posted = transaction(POSTED, PENDING, false);
    var feed =
        new FakeBank(
            new Page(List.of(pending), List.of(), List.of(), Map.of(), MIDDLE, true),
            new Page(
                List.of(posted),
                List.of(),
                List.of(PENDING),
                Map.of(CARD, AccountKind.CREDIT_CARD),
                END,
                false));
    var sync = new BankSyncSequence(feed, ledger);
    var attempt = new BankSyncSequence.Attempt();

    assertTrue(sync.stage(CONNECTION, "lease", attempt).hasMore());
    assertEquals(START, ledger.checkpoint);
    assertTrue(ledger.transactions.isEmpty());

    assertFalse(sync.stage(CONNECTION, "lease", attempt).hasMore());
    assertEquals(List.of(START, MIDDLE), feed.requested);
    assertEquals(Map.of(POSTED, posted), ledger.transactions);
    assertEquals(END, ledger.checkpoint);
    assertEquals(Map.of(CARD, AccountKind.CREDIT_CARD), ledger.accountKinds);
    assertEquals(1, ledger.commits);
  }

  @Test
  void aRestartDiscardsEveryPreviouslyStagedChange() {
    var ledger = new MemoryLedger();
    var feed =
        new FakeBank(
            new Page(
                List.of(transaction(PENDING, null, true)),
                List.of(),
                List.of(),
                Map.of(),
                MIDDLE,
                true),
            null,
            new Page(List.of(), List.of(), List.of(), Map.of(), END, false));
    var sync = new BankSyncSequence(feed, ledger);
    var attempt = new BankSyncSequence.Attempt();

    sync.stage(CONNECTION, "lease", attempt);
    assertEquals(
        ProviderFailure.Kind.RESTART_SEQUENCE,
        assertThrows(ProviderFailure.class, () -> sync.stage(CONNECTION, "lease", attempt)).kind());
    assertEquals(0, ledger.commits);
    attempt.restart();
    sync.stage(CONNECTION, "lease", attempt);

    assertEquals(List.of(START, MIDDLE, START), feed.requested);
    assertEquals(END, ledger.checkpoint);
    assertTrue(ledger.transactions.isEmpty());
  }

  @Test
  void aContinuationCycleNeverCommitsStagedRowsOrCheckpoint() {
    var ledger = new MemoryLedger();
    var feed =
        new FakeBank(
            new Page(List.of(transaction(PENDING, null, true)), List.of(), List.of(),
                Map.of(), MIDDLE, true),
            new Page(List.of(), List.of(), List.of(), Map.of(), END, true),
            new Page(List.of(), List.of(), List.of(), Map.of(), MIDDLE, true));
    var sync = new BankSyncSequence(feed, ledger);
    var attempt = new BankSyncSequence.Attempt();

    sync.stage(CONNECTION, "lease", attempt);
    sync.stage(CONNECTION, "lease", attempt);
    var failure =
        assertThrows(ProviderFailure.class, () -> sync.stage(CONNECTION, "lease", attempt));

    assertEquals("INVALID_PAGE_PROGRESS", failure.diagnosticCode());
    assertEquals(START, ledger.checkpoint);
    assertTrue(ledger.transactions.isEmpty());
    assertEquals(0, ledger.commits);
  }

  @Test
  void aTerminalPageWithMissingOrRepeatedCheckpointNeverCommitsStagedRows() {
    for (SyncCheckpoint invalid : java.util.Arrays.asList(null, START, MIDDLE)) {
      var ledger = new MemoryLedger();
      var feed = new FakeBank(
          new Page(List.of(transaction(PENDING, null, true)), List.of(), List.of(),
              Map.of(), MIDDLE, true),
          new Page(List.of(), List.of(), List.of(PENDING), Map.of(), invalid, false));
      var sync = new BankSyncSequence(feed, ledger);
      var attempt = new BankSyncSequence.Attempt();

      sync.stage(CONNECTION, "lease", attempt);
      var failure = assertThrows(ProviderFailure.class,
          () -> sync.stage(CONNECTION, "lease", attempt));

      assertEquals("INVALID_PAGE_PROGRESS", failure.diagnosticCode());
      assertEquals(START, ledger.checkpoint);
      assertTrue(ledger.transactions.isEmpty());
      assertEquals(0, ledger.commits);
    }
  }

  @Test
  void anEmptyFinalPageMayRetainTheCurrentCheckpoint() {
    var ledger = new MemoryLedger();
    var feed = new FakeBank(new Page(List.of(), List.of(), List.of(), Map.of(), START, false));
    var sync = new BankSyncSequence(feed, ledger);
    assertFalse(sync.stage(CONNECTION, "lease", new BankSyncSequence.Attempt()).hasMore());
    assertEquals(START, ledger.checkpoint);
    assertEquals(1, ledger.commits);
  }

  @Test
  void emptyInitializationWithoutACursorPreservesTheUninitializedCheckpoint() {
    var ledger = new MemoryLedger();
    ledger.checkpoint = null;
    var feed = new FakeBank(new Page(List.of(), List.of(), List.of(), Map.of(), null, false));
    var sync = new BankSyncSequence(feed, ledger);

    assertFalse(sync.stage(CONNECTION, "lease", new BankSyncSequence.Attempt()).hasMore());
    assertNull(ledger.checkpoint);
    assertTrue(ledger.transactions.isEmpty());
  }

  private static ImportedTransaction transaction(
      BankReference source, BankReference prior, boolean pending) {
    return new ImportedTransaction(
        source,
        CARD,
        prior,
        "Shop",
        "Food",
        Instant.EPOCH,
        LocalDate.of(2026, 1, 1),
        pending,
        20,
        "CAD",
        null,
        new Evidence(
            false, false, false, false, false, ImportedTransaction.RepaymentSignal.NO_CATEGORY),
        null);
  }

  private static final class FakeBank implements BankTransactionFeed {
    private final Page[] pages;
    private final List<SyncCheckpoint> requested = new ArrayList<>();

    private FakeBank(Page... pages) {
      this.pages = pages;
    }

    @Override
    public Page fetch(
        BankReference connection, BankCredential credential, SyncCheckpoint checkpoint) {
      assertEquals(CONNECTION, connection);
      assertEquals("test-only-credential", credential.value());
      requested.add(checkpoint);
      Page page = pages[requested.size() - 1];
      if (page == null)
        throw new ProviderFailure(ProviderFailure.Kind.RESTART_SEQUENCE, "MUTATED", "Feed changed");
      return page;
    }
  }

  private static final class MemoryLedger implements SyncSequenceStore {
    private final Map<BankReference, ImportedTransaction> transactions = new HashMap<>();
    private Map<BankReference, AccountKind> accountKinds = Map.of();
    private SyncCheckpoint checkpoint = START;
    private int commits;

    @Override
    public Connection load(BankReference reference) {
      return new Connection(
          "local-row", "owner", reference, new BankCredential("test-only-credential"), checkpoint);
    }

    @Override
    public void commit(
        Connection connection,
        String lease,
        SyncCheckpoint start,
        SyncCheckpoint next,
        List<Page> pages,
        Map<BankReference, AccountKind> accounts) {
      assertEquals("local-row", connection.localId());
      assertEquals("lease", lease);
      assertEquals(checkpoint, start);
      for (var page : pages) {
        page.added().forEach(tx -> transactions.put(tx.source(), tx));
        page.modified().forEach(tx -> transactions.put(tx.source(), tx));
        page.removed().forEach(transactions::remove);
      }
      accountKinds = accounts;
      checkpoint = next;
      commits++;
    }
  }
}
