package com.fintechapp.fintech_api.banking.infrastructure.sync;

import com.fintechapp.fintech_api.banking.adapters.plaid.PlaidBankGateway;
import com.fintechapp.fintech_api.banking.application.BankSyncSequence;
import com.fintechapp.fintech_api.banking.application.ports.ProviderFailure;
import com.fintechapp.fintech_api.service.PlaidPaginationMutationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Adapts the existing item lease driver to the provider-independent sync sequence. */
public class PlaidSyncPageBridge {
  public record SyncPageResult(String nextCursor, boolean hasMore) {}

  public static final class SyncAttempt {
    private final BankSyncSequence.Attempt attempt = new BankSyncSequence.Attempt();

    public void restart() {
      attempt.restart();
    }
  }

  private final BankSyncSequence sequence;

  public PlaidSyncPageBridge(BankSyncSequence sequence) {
    this.sequence = sequence;
  }

  public SyncPageResult fetchAndApplySyncPage(String itemId, String lease, SyncAttempt attempt) {
    try {
      var result = sequence.stage(PlaidBankGateway.reference(itemId), lease, attempt.attempt);
      return new SyncPageResult(
          result.checkpoint() == null ? null : result.checkpoint().value(), result.hasMore());
    } catch (ProviderFailure failure) {
      if (failure.kind() == ProviderFailure.Kind.RESTART_SEQUENCE) {
        throw new PlaidPaginationMutationException();
      }
      throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, failure.getMessage(), failure);
    }
  }
}
