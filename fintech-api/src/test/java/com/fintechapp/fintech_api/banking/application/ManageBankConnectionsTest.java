package com.fintechapp.fintech_api.banking.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fintechapp.fintech_api.banking.application.api.BankConnections.Connection;
import com.fintechapp.fintech_api.banking.application.api.BankConnections.SyncStatus;
import com.fintechapp.fintech_api.banking.application.api.BankingFailure;
import com.fintechapp.fintech_api.banking.application.ports.BankLinkGateway;
import com.fintechapp.fintech_api.banking.application.ports.BankLinkGateway.Exchange;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionStore;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionStore.Attempt;
import com.fintechapp.fintech_api.banking.application.ports.ConnectionStore.ProtectedCredential;
import com.fintechapp.fintech_api.banking.domain.BankCredential;
import com.fintechapp.fintech_api.banking.domain.BankReference;
import com.fintechapp.fintech_api.banking.domain.ConnectionAccess;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ManageBankConnectionsTest {
  private static final BankReference REMOTE = new BankReference("test-bank", "remote");
  private static final UUID ATTEMPT = UUID.randomUUID();
  private static final SyncStatus QUEUED = new SyncStatus("QUEUED", 0, null);
  private final ConnectionStore store = mock(ConnectionStore.class);
  private final BankLinkGateway gateway = mock(BankLinkGateway.class);
  private final ManageBankConnections connections =
      new ManageBankConnections(gateway, store, new ConnectionAccess(true, null));

  @Test
  void aCommittedAttemptIsReplayedWithoutSendingTheOneTimeProofAgain() {
    var reserved = new Attempt(ATTEMPT, "owner", "EXCHANGING", null, true);
    var replay = new Attempt(ATTEMPT, "owner", "CONNECTED", "local", false);
    var credential = new BankCredential("fake-provider-credential");
    var ciphertext = new ProtectedCredential("test-ciphertext");
    var committed =
        new Connection("local", REMOTE, "Bank", Instant.EPOCH, "ACTIVE", false, null, null, QUEUED);
    when(store.reserve("owner", "proof")).thenReturn(reserved, replay);
    when(gateway.exchange("proof")).thenReturn(new Exchange(REMOTE, credential, "request"));
    when(store.protect(credential)).thenReturn(ciphertext);
    when(store.register(reserved, REMOTE, ciphertext)).thenReturn(committed);
    when(store.find("owner", "local")).thenReturn(Optional.of(committed));
    when(store.syncStatus(REMOTE)).thenReturn(Optional.of(QUEUED));

    assertEquals(committed, connections.connect("owner", " proof "));
    assertEquals(committed, connections.connect("owner", "proof"));
    var order = inOrder(store, gateway);
    order.verify(store).reserve("owner", "proof");
    order.verify(gateway).exchange("proof");
    order.verify(store).protect(credential);
    order.verify(store).register(reserved, REMOTE, ciphertext);
    order.verify(store).reserve("owner", "proof");
    verify(gateway, times(1)).exchange("proof");
  }

  @Test
  void aFailedRegistrationQueuesTheSameProtectedCredential() {
    var reserved = new Attempt(ATTEMPT, "owner", "EXCHANGING", null, true);
    var credential = new BankCredential("fake-provider-credential");
    var ciphertext = new ProtectedCredential("test-ciphertext");
    when(store.reserve("owner", "proof")).thenReturn(reserved);
    when(gateway.exchange("proof")).thenReturn(new Exchange(REMOTE, credential, "request"));
    when(store.protect(credential)).thenReturn(ciphertext);
    when(store.register(reserved, REMOTE, ciphertext)).thenThrow(new IllegalStateException());
    when(store.recordFailure(reserved, REMOTE, ciphertext, "request", "IllegalStateException"))
        .thenReturn(true);

    var failure = assertThrows(BankingFailure.class, () -> connections.connect("owner", "proof"));
    assertEquals(BankingFailure.Kind.UNCONFIRMED, failure.kind());
    assertTrue(failure.getMessage().contains("Cleanup was scheduled"));
    verify(store, times(1)).protect(credential);
  }
}
