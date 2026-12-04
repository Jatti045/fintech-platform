package com.fintechapp.fintech_api.banking.adapters.persistence;

import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidBankGateway;
import com.fintechapp.fintech_api.banking.application.ports.BankTransactionFeed.Page;
import com.fintechapp.fintech_api.banking.application.ports.SyncSequenceStore;
import com.fintechapp.fintech_api.banking.domain.BankCredential;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction;
import com.fintechapp.fintech_api.banking.domain.ImportedTransaction.AccountKind;
import com.fintechapp.fintech_api.banking.domain.SyncCheckpoint;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.InternalTransferReconciliationService;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.PlaidTransactionIngestService;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.PlaidTransactionIngestService.PlaidTransaction;
import com.fintechapp.fintech_api.model.PlaidItem;
import com.fintechapp.fintech_api.model.User;
import com.fintechapp.fintech_api.repository.PlaidItemRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.service.CurrencyConversionService;
import com.fintechapp.fintech_api.service.EncryptionService;
import com.fintechapp.fintech_api.service.FinancialCacheInvalidator;
import com.fintechapp.fintech_api.service.StalePlaidSyncPageException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

/** Bridges the old ledger schema and transaction participants to the atomic sequence contract. */
public final class JdbcSyncSequenceStore implements SyncSequenceStore {
  private static final Logger logger = LoggerFactory.getLogger(JdbcSyncSequenceStore.class);
  private final EncryptionService encryption;
  private final PlaidItemRepository plaidItemRepository;
  private final UserRepository userRepository;
  private final PlaidTransactionIngestService ingestService;
  private final FinancialCacheInvalidator cacheInvalidator;
  private final InternalTransferReconciliationService transferReconciliation;
  private final TransactionTemplate transactionTemplate;

  public JdbcSyncSequenceStore(
      EncryptionService encryption,
      PlaidItemRepository plaidItemRepository,
      UserRepository userRepository,
      PlaidTransactionIngestService ingestService,
      FinancialCacheInvalidator cacheInvalidator,
      InternalTransferReconciliationService transferReconciliation,
      TransactionTemplate transactionTemplate) {
    this.encryption = encryption;
    this.plaidItemRepository = plaidItemRepository;
    this.userRepository = userRepository;
    this.ingestService = ingestService;
    this.cacheInvalidator = cacheInvalidator;
    this.transferReconciliation = transferReconciliation;
    this.transactionTemplate = transactionTemplate;
  }

  @Override
  public Connection load(BankReference reference) {
    PlaidItem item =
        plaidItemRepository
            .findByItemId(providerId(reference))
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Plaid item not found"));
    try {
      return new Connection(
          item.getId(),
          item.getUser().getId(),
          reference,
          new BankCredential(encryption.decrypt(item.getAccessTokenEncrypted())),
          item.getCursor() == null ? null : new SyncCheckpoint(item.getCursor()));
    } catch (IllegalStateException ex) {
      throw new ResponseStatusException(
          HttpStatus.INTERNAL_SERVER_ERROR, "Could not decrypt Plaid access token.", ex);
    }
  }

  @Override
  public void commit(
      Connection connection,
      String leaseToken,
      SyncCheckpoint start,
      SyncCheckpoint next,
      List<Page> pages,
      Map<BankReference, AccountKind> accounts) {
    String itemId = providerId(connection.reference());
    String userId = connection.ownerId();
    // Warm distinct currency pairs before acquiring the writer and item row locks.
    // The write still resolves currency from the locked user and checks quote expiry.
    User snapshot =
        userRepository
            .findById(userId)
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    for (var page : pages) {
      ingestService.prepareRates(
          snapshot,
          java.util.stream.Stream.concat(page.added().stream(), page.modified().stream())
              .map(tx -> legacyTransaction(tx, itemId, Map.of()))
              .toList());
    }

    // Step 3: Fence and persist the COMPLETE sequence in one transaction.
    CurrencyConversionService.withPreparedRates(
        ingestService.currencyConversion(),
        () ->
            inTransaction(status -> {
              transferReconciliation.lockUser(userId);
              PlaidItem managedItem =
                  plaidItemRepository
                      .findByItemIdForUpdate(itemId)
                      .orElseThrow(() ->
                          new ResponseStatusException(
                              HttpStatus.NOT_FOUND, "Plaid item not found"));

              // The row lock serializes writers; ownership and the input cursor fence
              // responses fetched before another worker took over or advanced the item.
              if (!StringUtils.hasText(leaseToken)
                  || !leaseToken.equals(managedItem.getSyncLockToken())
                  || managedItem.getSyncLockExpiresAt() == null
                  || !managedItem.getSyncLockExpiresAt().isAfter(Instant.now())
                  || !Objects.equals(unwrap(start), managedItem.getCursor())
                  || !Objects.equals(connection.localId(), managedItem.getId())
                  || !Objects.equals(userId, managedItem.getUser().getId())) {
                throw new StalePlaidSyncPageException(itemId);
              }

              User user =
                  userRepository
                      .findById(userId)
                      .orElseThrow(() ->
                          new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
              for (var page : pages) {
                ingestService.upsertAddedBatch(
                    user,
                    page.added().stream()
                        .map(tx -> legacyTransaction(tx, itemId, accounts))
                        .toList());
                for (var tx : page.modified()) {
                  ingestService.upsertTransaction(user, legacyTransaction(tx, itemId, accounts));
                }
                if (!page.removed().isEmpty()) {
                  ingestService.removeByPlaidIds(
                      page.removed().stream().map(JdbcSyncSequenceStore::providerId).toList(),
                      userId);
                }
                ingestService.flushPendingWrites();
              }
              transferReconciliation.reconcile(userId);

              managedItem.setCursor(unwrap(next));
              managedItem.setLastSyncedAt(Instant.now());
              managedItem.setSyncError(false);
              plaidItemRepository.save(managedItem);

              logger.info(
                  "Plaid sync sequence applied for item_id={}: pages={}, new_cursor={}",
                  itemId,
                  pages.size(),
                  managedItem.getCursor());

              cacheInvalidator.evictFinancialDataAfterCommit(userId);

              registerCursorCommitMilestone(itemId, userId, unwrap(start), managedItem.getCursor());

              return null;
            }));
  }

  /**
   * Logs a persistence milestone only after the surrounding transaction has actually committed, so
   * the INFO line is a reliable signal that the page's rows and the updated cursor are durable.
   */
  private void registerCursorCommitMilestone(
      String itemId, String userId, String oldCursor, String newCursor) {
    if (!TransactionSynchronizationManager.isSynchronizationActive()) {
      return;
    }
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCommit() {
            logger.info(
                "Committed Plaid sync page for item_id={} user_id={}: cursor {} -> {}",
                itemId,
                userId,
                oldCursor,
                newCursor);
          }
        });
  }

  private <T> T inTransaction(TransactionCallback<T> action) {
    return transactionTemplate == null
        ? action.doInTransaction(new SimpleTransactionStatus())
        : transactionTemplate.execute(action);
  }

  private static String unwrap(SyncCheckpoint checkpoint) {
    return checkpoint == null ? null : checkpoint.value();
  }

  private static String providerId(BankReference reference) {
    if (reference == null) return null;
    if (!PlaidBankGateway.PROVIDER.equals(reference.provider())) {
      throw new IllegalArgumentException("Legacy storage only supports Plaid references");
    }
    return reference.value();
  }

  private static PlaidTransaction legacyTransaction(
      ImportedTransaction tx, String itemId, Map<BankReference, AccountKind> accounts) {
    var metadata = tx.provenance() instanceof PlaidBankGateway.Metadata plaid ? plaid : null;
    var kind = tx.account() == null ? null : accounts.get(tx.account());
    return new PlaidTransaction(
        providerId(tx.source()),
        tx.name(),
        tx.date(),
        metadata == null ? tx.category() : metadata.rawCategory(),
        tx.signedAmount(),
        tx.evidence().knownTransfer(),
        tx.isoCurrency(),
        tx.alternativeCurrency(),
        providerId(tx.account()),
        itemId,
        metadata == null ? null : metadata.detailed(),
        tx.pending(),
        providerId(tx.pendingSource()),
        tx.postedDate(),
        metadata == null ? null : metadata.institutionCode(),
        metadata == null ? null : metadata.primary(),
        metadata == null ? null : metadata.confidence(),
        kind,
        tx.category(),
        tx.evidence());
  }
}
