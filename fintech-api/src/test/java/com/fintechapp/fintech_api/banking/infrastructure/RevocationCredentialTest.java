package com.fintechapp.fintech_api.banking.infrastructure;

import static org.mockito.Mockito.*;

import com.fintechapp.fintech_api.banking.application.ports.BankRevocationGateway;
import com.fintechapp.fintech_api.banking.application.ports.RevocationJobs;
import com.fintechapp.fintech_api.banking.application.ports.RevocationJobs.Claim;
import com.fintechapp.fintech_api.banking.infrastructure.sync.PlaidRevocationWorker;
import com.fintechapp.fintech_api.service.EncryptionService;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class RevocationCredentialTest {
  @Test
  void anUnreadableCredentialIsRetriedWithoutInvokingTheProvider() {
    var jobs = mock(RevocationJobs.class);
    var gateway = mock(BankRevocationGateway.class);
    var encryption = new EncryptionService("in-memory-test-encryption-key");
    var worker = new PlaidRevocationWorker(jobs, gateway, encryption, Runnable::run);
    var claim = new Claim("job", "unreadable-ciphertext", 1, "claim");
    when(jobs.claimNext()).thenReturn(Optional.of(claim));

    worker.processOne();

    verify(jobs).retry(claim, "CREDENTIAL_DECRYPT_FAILED");
    verify(jobs, never()).complete(any());
    verifyNoInteractions(gateway);
  }
}
