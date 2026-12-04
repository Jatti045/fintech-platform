package com.fintechapp.fintech_api.banking.application.ports;

import java.time.Duration;

public interface SyncLeaseStore {
  boolean tryAcquire(String reference, String owner, Duration lifetime);

  boolean release(String reference, String owner);

  boolean extend(String reference, String owner, Duration lifetime);
}
