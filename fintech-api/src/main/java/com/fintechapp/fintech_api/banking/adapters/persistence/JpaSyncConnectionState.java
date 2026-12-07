package com.fintechapp.fintech_api.banking.adapters.persistence;

import com.fintechapp.fintech_api.banking.application.ports.SyncConnectionState;
import com.fintechapp.fintech_api.repository.PlaidItemRepository;
import java.time.Instant;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public final class JpaSyncConnectionState implements SyncConnectionState {
  private final PlaidItemRepository items;

  public JpaSyncConnectionState(PlaidItemRepository items) {
    this.items = items;
  }

  @Override
  public Optional<String> ownerOf(String reference) {
    return items.findByItemId(reference).map(item -> item.getUser().getId());
  }

  @Override
  public boolean recordSyncError(String reference, String leaseToken, boolean error) {
    return items.updateLeasedSyncError(reference, leaseToken, error, Instant.now()) > 0;
  }
}
