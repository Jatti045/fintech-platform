package com.fintechapp.fintech_api.banking.application;

import static com.fintechapp.fintech_api.banking.application.api.BankingFailure.Kind.*;

import com.fintechapp.fintech_api.banking.application.api.BankConnections;
import com.fintechapp.fintech_api.banking.application.api.BankingFailure;
import com.fintechapp.fintech_api.banking.application.ports.BankLinkGateway;
import com.fintechapp.fintech_api.banking.application.ports.BankLinkGateway.Exchange;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionStore;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionStore.Attempt;
import com.fintechapp.fintech_api.banking.domain.BankLinkSession;
import com.fintechapp.fintech_api.banking.domain.ConnectionAccess;
import java.util.List;

public final class ManageBankConnections implements BankConnections {
  private final BankLinkGateway gateway;
  private final ConnectionStore store;
  private final ConnectionAccess access;

  public ManageBankConnections(
      BankLinkGateway gateway, ConnectionStore store, ConnectionAccess access) {
    this.gateway = gateway;
    this.store = store;
    this.access = access;
  }

  @Override
  public boolean canConnect(String owner) {
    return access.allows(requireOwner(owner));
  }

  @Override
  public BankLinkSession startLink(String owner) {
    requireNewConnectionAccess(owner);
    return gateway.startLink(owner);
  }

  @Override
  public Connection connect(String owner, String publicToken) {
    requireNewConnectionAccess(owner);
    if (publicToken == null || publicToken.isBlank()) {
      throw new BankingFailure(INVALID_INPUT, "Public token is required");
    }
    String token = publicToken.trim();
    Attempt attempt = store.reserve(owner, token);
    if (!owner.equals(attempt.owner())) {
      throw new BankingFailure(CONFLICT, "This bank connection attempt is unavailable.");
    }
    if (!attempt.reserved()) return replay(attempt);

    Exchange response = null;
    ConnectionStore.ProtectedCredential protectedCredential = null;
    try {
      response = gateway.exchange(token);
      if (response.connection() == null
          || response.connection().value().isBlank()
          || response.credential() == null
          || response.credential().value().isBlank()) {
        throw new IllegalStateException("Incomplete provider exchange response");
      }
      protectedCredential = store.protect(response.credential());
      return store.register(attempt, response.connection(), protectedCredential);
    } catch (RuntimeException failure) {
      boolean cleanup =
          store.recordFailure(
              attempt,
              response == null ? null : response.connection(),
              protectedCredential,
              response == null ? null : response.supportReference(),
              failure.getClass().getSimpleName());
      throw new BankingFailure(
          UNCONFIRMED,
          cleanup
              ? "Bank connection could not be saved. Cleanup was scheduled. Start a new bank"
                  + " connection."
              : "Bank connection could not be confirmed. Refresh your bank list or contact support"
                  + " with reference "
                  + attempt.id()
                  + ".");
    }
  }

  private Connection replay(Attempt attempt) {
    if ("CONNECTED".equals(attempt.state())) {
      Connection connection =
          store
              .find(attempt.owner(), attempt.localId())
              .orElseThrow(() -> new BankingFailure(REMOVED, "Bank connection was removed."));
      var sync =
          store
              .syncStatus(connection.reference())
              .orElseThrow(() -> new IllegalStateException("Missing initial bank sync job"));
      return withStatus(connection, sync);
    }
    if ("CLEANUP_QUEUED".equals(attempt.state())) {
      throw new BankingFailure(CONFLICT, "Start a new bank connection.");
    }
    throw new BankingFailure(
        CONFLICT,
        "Bank connection is in progress or could not be confirmed. Retry this attempt or contact"
            + " support with reference "
            + attempt.id()
            + ".");
  }

  @Override
  public List<Connection> list(String owner) {
    return store.list(requireOwner(owner));
  }

  @Override
  public BankLinkSession startRepair(String owner, String localId) {
    return gateway.startRepair(requireOwner(owner), store.credential(owner, localId));
  }

  @Override
  public Connection completeRepair(String owner, String localId) {
    return store.reactivate(requireOwner(owner), localId);
  }

  private static Connection withStatus(Connection connection, SyncStatus sync) {
    return new Connection(
        connection.id(),
        connection.reference(),
        connection.institutionName(),
        connection.createdAt(),
        connection.status(),
        connection.syncError(),
        connection.lastSyncedAt(),
        connection.reauthRequestedAt(),
        sync);
  }

  @Override
  public SyncRequest requestSync(String owner, String localId) {
    var connection =
        store
            .find(requireOwner(owner), localId)
            .orElseThrow(() -> new BankingFailure(NOT_FOUND, "Plaid item not found"));
    var sync = store.requestSync(connection.reference(), true);
    if ("REMOVED".equals(sync.status())) {
      throw new BankingFailure(NOT_FOUND, "Plaid item not found");
    }
    if ("ACTION_REQUIRED".equals(sync.status())) {
      throw new BankingFailure(CONFLICT, "Reconnect this bank before syncing.");
    }
    return new SyncRequest(connection.reference(), sync);
  }

  @Override
  public String disconnect(String owner, String localId) {
    return store.disconnect(requireOwner(owner), localId);
  }

  private static String requireOwner(String owner) {
    if (owner == null || owner.isBlank()) throw new BankingFailure(UNAUTHENTICATED, "Unauthorized");
    return owner;
  }

  private void requireNewConnectionAccess(String owner) {
    if (!canConnect(owner))
      throw new BankingFailure(LINK_RESTRICTED, "Bank linking is currently private.");
  }
}
