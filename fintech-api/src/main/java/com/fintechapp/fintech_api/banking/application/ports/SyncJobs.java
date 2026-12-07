package com.fintechapp.fintech_api.banking.application.ports;

import java.time.Instant;
import java.util.Optional;

/** Durable coalescing queue. Claim ownership fences renewal and terminal transitions. */
public interface SyncJobs {
  record JobClaim(String itemId, long claimedVersion, int attemptCount, String owner) {}

  record JobStatus(String status, Integer attemptCount, Instant nextAttemptAt) {}

  JobStatus ensureInitialSync(String reference);

  JobStatus requestSync(String reference, boolean manual);

  /** Queues replacement work within the transaction holding the repaired item lock. */
  JobStatus restartAfterRepair(String reference);

  Optional<JobStatus> statusForItem(String reference);

  void markActionRequired(String reference);

  Optional<JobClaim> claimNext();

  boolean renew(JobClaim claim);

  boolean complete(JobClaim claim);

  boolean retry(JobClaim claim, String diagnosticCode);

  boolean requireAction(JobClaim claim, String diagnosticCode);

  boolean fail(JobClaim claim, String diagnosticCode);
}
