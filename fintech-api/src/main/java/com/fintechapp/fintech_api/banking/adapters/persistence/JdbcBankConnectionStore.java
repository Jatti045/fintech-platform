package com.fintechapp.fintech_api.banking.adapters.persistence;

import static com.fintechapp.fintech_api.banking.application.api.BankingFailure.Kind.NOT_FOUND;
import static com.fintechapp.fintech_api.banking.application.api.BankingFailure.Kind.UNAUTHENTICATED;

import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidBankGateway;
import com.fintechapp.fintech_api.banking.application.api.BankConnections.Connection;
import com.fintechapp.fintech_api.banking.application.api.BankConnections.SyncStatus;
import com.fintechapp.fintech_api.banking.application.api.BankingFailure;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionHealthStore;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionStore;
import com.fintechapp.fintech_api.banking.application.ports.OwnerBankConnectionStore;
import com.fintechapp.fintech_api.banking.application.ports.RevocationJobs;
import com.fintechapp.fintech_api.banking.application.ports.SyncJobs;
import com.fintechapp.fintech_api.banking.domain.BankCredential;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import com.fintechapp.fintech_api.banking.infrastructure.ledger.InternalTransferReconciliationService;
import com.fintechapp.fintech_api.model.PlaidItem;
import com.fintechapp.fintech_api.model.PlaidItemStatus;
import com.fintechapp.fintech_api.repository.PlaidItemRepository;
import com.fintechapp.fintech_api.repository.UserRepository;
import com.fintechapp.fintech_api.service.EncryptionService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

public class JdbcBankConnectionStore
    implements ConnectionStore, OwnerBankConnectionStore, ConnectionHealthStore {
  private static final Logger logger = LoggerFactory.getLogger(JdbcBankConnectionStore.class);
  private final EncryptionService encryption;
  private final PlaidItemRepository items;
  private final UserRepository users;
  private final SyncJobs sync;
  private final RevocationJobs revocations;
  private final InternalTransferReconciliationService transfers;
  private final JdbcTemplate jdbc;
  private final TransactionTemplate transactions;

  public JdbcBankConnectionStore(
      EncryptionService encryption,
      PlaidItemRepository items,
      UserRepository users,
      SyncJobs sync,
      RevocationJobs revocations,
      InternalTransferReconciliationService transfers,
      JdbcTemplate jdbc,
      PlatformTransactionManager manager) {
    this.encryption = encryption;
    this.items = items;
    this.users = users;
    this.sync = sync;
    this.revocations = revocations;
    this.transfers = transfers;
    this.jdbc = jdbc;
    this.transactions = new TransactionTemplate(manager);
  }

  @Override
  @Transactional(propagation = Propagation.NEVER)
  public Attempt reserve(String owner, String token) {
    return transactions.execute(status -> reserveDigest(owner, digest(token)));
  }

  @Override
  public ProtectedCredential protect(BankCredential credential) {
    return new ProtectedCredential(encryption.encrypt(credential.value()));
  }

  @Override
  public Connection register(
      Attempt attempt, BankReference reference, ProtectedCredential credential) {
    return transactions.execute(
        status -> finish(attempt, providerId(reference), credential.value()));
  }

  @Override
  public boolean recordFailure(
      Attempt attempt,
      BankReference reference,
      ProtectedCredential credential,
      String supportReference,
      String failureType) {
    String remoteId = reference == null ? null : providerId(reference);
    boolean queued = compensate(attempt, remoteId, credential == null ? null : credential.value());
    logger.warn(
        "Bank connection failed attempt_id={} item_id={} request_id={} cleanup_queued={}"
            + " error_type={}",
        attempt.id(),
        safeId(remoteId),
        safeId(supportReference),
        queued,
        failureType);
    return queued;
  }

  @Override
  public Optional<Connection> find(String owner, String localId) {
    return items.findByIdAndUser_Id(localId, owner).map(item -> view(item, null));
  }

  @Override
  public Optional<SyncStatus> syncStatus(BankReference reference) {
    return sync.statusForItem(providerId(reference)).map(JdbcBankConnectionStore::status);
  }

  @Override
  public List<Connection> list(String owner) {
    return items.findByUser_IdOrderByCreatedAtDesc(owner).stream()
        .map(item ->
            view(
                item,
                sync.statusForItem(item.getItemId())
                    .map(JdbcBankConnectionStore::status)
                    .orElseGet(() ->
                        new SyncStatus(
                            item.getLastSyncedAt() == null ? "QUEUED" : "SUCCEEDED", 0, null))))
        .toList();
  }

  @Override
  public BankCredential credential(String owner, String localId) {
    var item = owned(owner, localId);
    try {
      return new BankCredential(encryption.decrypt(item.getAccessTokenEncrypted()));
    } catch (IllegalStateException ex) {
      throw new ResponseStatusException(
          HttpStatus.INTERNAL_SERVER_ERROR, "Could not decrypt Plaid access token.", ex);
    }
  }

  @Override
  @Transactional
  public Connection reactivate(String owner, String localId) {
    var item = items.findOwnedForUpdate(localId, owner)
        .orElseThrow(() -> new BankingFailure(NOT_FOUND, "Plaid item not found"));
    String itemId = item.getItemId();
    if (item.getStatus() != PlaidItemStatus.REQUIRES_REAUTH) {
      // Proactive Link updates and repeated callbacks can request a refresh without revoking a worker.
      return view(item, status(sync.requestSync(itemId, false)));
    }
    items.clearRequiresReauth(
        itemId, PlaidItemStatus.ACTIVE, PlaidItemStatus.REQUIRES_REAUTH, Instant.now());
    return view(owned(owner, localId), status(sync.restartAfterRepair(itemId)));
  }

  @Override
  public SyncStatus requestSync(BankReference reference, boolean manual) {
    return status(sync.requestSync(providerId(reference), manual));
  }

  @Override
  @Transactional
  public String disconnect(String owner, String localId) {
    transfers.lockUser(owner);
    var item = owned(owner, localId);
    items.flush();
    revocations.enqueueForItem(item.getId());
    items.delete(item);
    logger.info(
        "Disconnected Plaid item locally; remote revocation pending job_id={}", item.getId());
    return item.getId();
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void enqueueRevocations(String owner) {
    items.flush();
    revocations.enqueueForUser(owner);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void removeConnections(String owner) {
    items.deleteByUser_Id(owner);
  }

  @Override
  @Transactional
  public boolean markExpired(BankReference reference) {
    String itemId = providerId(reference);
    if (items.markRequiresReauth(itemId, PlaidItemStatus.REQUIRES_REAUTH, Instant.now()) == 0) {
      return false;
    }
    sync.markActionRequired(itemId);
    return true;
  }

  @Override
  @Transactional
  public boolean markRepaired(BankReference reference) {
    String itemId = providerId(reference);
    if (items.clearRequiresReauth(
            itemId, PlaidItemStatus.ACTIVE, PlaidItemStatus.REQUIRES_REAUTH, Instant.now()) == 0) {
      return false;
    }
    sync.restartAfterRepair(itemId);
    return true;
  }

  @Override
  public void removeRevoked(BankReference reference) {
    items.findByItemId(providerId(reference)).ifPresent(items::delete);
  }

  private PlaidItem owned(String owner, String localId) {
    return items
        .findByIdAndUser_Id(localId, owner)
        .orElseThrow(() -> new BankingFailure(NOT_FOUND, "Plaid item not found"));
  }

  private static Connection view(PlaidItem item, SyncStatus sync) {
    return new Connection(
        item.getId(),
        PlaidBankGateway.reference(item.getItemId()),
        item.getInstitutionName(),
        item.getCreatedAt(),
        item.getStatus() == null ? "ACTIVE" : item.getStatus().name(),
        item.isSyncError(),
        item.getLastSyncedAt(),
        item.getReauthRequestedAt(),
        sync);
  }

  private static SyncStatus status(SyncJobs.JobStatus status) {
    return new SyncStatus(status.status(), status.attemptCount(), status.nextAttemptAt());
  }

  private static String providerId(BankReference reference) {
    if (!PlaidBankGateway.PROVIDER.equals(reference.provider())) {
      throw new IllegalArgumentException("Legacy storage only supports Plaid references");
    }
    return reference.value();
  }

  private Attempt reserveDigest(String userId, String digest) {
    users.findByIdForUpdate(userId).orElseThrow(() -> new BankingFailure(UNAUTHENTICATED, null));
    UUID id = UUID.randomUUID();
    int inserted =
        jdbc.update(
            """
            INSERT INTO plaid_connection_attempts(token_digest, attempt_id, user_id)
            VALUES (?, ?, ?) ON CONFLICT (token_digest) DO NOTHING
            """,
            digest,
            id,
            userId);
    return jdbc.queryForObject(
        """
        SELECT attempt_id, user_id, state, local_item_id FROM plaid_connection_attempts WHERE token_digest=?
        """,
        (rs, row) ->
            new Attempt(
                rs.getObject(1, UUID.class),
                rs.getString(2),
                rs.getString(3),
                rs.getString(4),
                inserted == 1),
        digest);
  }

  private Connection finish(Attempt attempt, String remoteId, String encryptedToken) {
    var user =
        users
            .findByIdForUpdate(attempt.owner())
            .orElseThrow(() -> new BankingFailure(UNAUTHENTICATED, null));
    // Serialize registration and compensation for the same provider item.
    lockRemoteItem(remoteId);
    Boolean cleanupPending =
        jdbc.queryForObject(
            "SELECT EXISTS(SELECT 1 FROM plaid_revocation_jobs WHERE id=?)",
            Boolean.class,
            cleanupId(remoteId));
    if (Boolean.TRUE.equals(cleanupPending))
      throw new IllegalStateException("Plaid item cleanup is pending");
    PlaidItem item = items.findByItemId(remoteId).orElse(null);
    if (item == null) {
      item = new PlaidItem();
      item.setUser(user);
      item.setItemId(remoteId);
      item.setAccessTokenEncrypted(encryptedToken);
      item = items.saveAndFlush(item);
    } else if (!attempt.owner().equals(item.getUser().getId())) {
      throw new IllegalStateException("Plaid item already registered");
    }
    var job = sync.ensureInitialSync(remoteId);
    jdbc.update(
        "UPDATE plaid_connection_attempts SET state='CONNECTED', local_item_id=? WHERE"
            + " attempt_id=?",
        item.getId(),
        attempt.id());
    return view(item, status(job));
  }

  private boolean compensate(Attempt attempt, String remoteId, String encryptedToken) {
    try {
      return Boolean.TRUE.equals(
          transactions.execute(status -> {
            boolean queued = false;
            if (StringUtils.hasText(remoteId) && StringUtils.hasText(encryptedToken)) {
              lockRemoteItem(remoteId);
              // The local commit may have succeeded despite a lost DB acknowledgement.
              if (items.findByItemId(remoteId).isEmpty()) {
                jdbc.update(
                    """
                    INSERT INTO plaid_revocation_jobs(id, access_token_encrypted)
                    VALUES (?, ?) ON CONFLICT (id) DO NOTHING
                    """,
                    cleanupId(remoteId),
                    encryptedToken);
                queued = true;
              }
            }
            jdbc.update(
                """
                UPDATE plaid_connection_attempts SET state=? WHERE attempt_id=? AND state='EXCHANGING'
                """,
                queued ? "CLEANUP_QUEUED" : "UNCONFIRMED",
                attempt.id());
            return queued;
          }));
    } catch (RuntimeException cleanupFailure) {
      return false;
    }
  }

  private void lockRemoteItem(String remoteId) {
    jdbc.query("SELECT pg_advisory_xact_lock(1920148835, hashtext(?))", rs -> {}, remoteId);
  }

  private static String cleanupId(String remoteId) {
    return UUID.nameUUIDFromBytes(
            ("plaid-connect-cleanup:" + remoteId).getBytes(StandardCharsets.UTF_8))
        .toString();
  }

  private static String safeId(String id) {
    return id != null && id.matches("[a-zA-Z0-9_-]{1,128}") ? id : "unavailable";
  }

  private static String digest(String token) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException unavailable) {
      throw new IllegalStateException("SHA-256 unavailable", unavailable);
    }
  }
}
