package com.fintechapp.fintech_api.banking.application;

import com.fintechapp.fintech_api.banking.application.api.ProcessSyncJob;
import com.fintechapp.fintech_api.banking.application.api.RunBankSync;
import com.fintechapp.fintech_api.banking.application.ports.SyncFailurePolicy;
import com.fintechapp.fintech_api.banking.application.ports.SyncFailurePolicy.Disposition;
import com.fintechapp.fintech_api.banking.application.ports.SyncJobs;
import com.fintechapp.fintech_api.banking.application.ports.SyncJobs.JobClaim;

public final class ExecuteSyncJob implements ProcessSyncJob {
  private static final System.Logger LOG = System.getLogger(ExecuteSyncJob.class.getName());

  private final SyncJobs jobs;
  private final RunBankSync sync;
  private final SyncFailurePolicy failurePolicy;

  public ExecuteSyncJob(SyncJobs jobs, RunBankSync sync, SyncFailurePolicy failurePolicy) {
    this.jobs = jobs;
    this.sync = sync;
    this.failurePolicy = failurePolicy;
  }

  @Override
  public void process(JobClaim claim) {
    LOG.log(
        System.Logger.Level.INFO,
        "Claimed bank sync job item_id={0} attempt={1} generation={2}",
        claim.itemId(),
        claim.attemptCount(),
        claim.claimedVersion());
    try {
      sync.syncItem(
          claim.itemId(),
          () -> {
            if (!jobs.renew(claim)) throw new JobLeaseLost();
          });
      boolean completed = jobs.complete(claim);
      LOG.log(
          completed ? System.Logger.Level.INFO : System.Logger.Level.WARNING,
          "Bank sync job item_id={0} generation={1} completed={2}",
          claim.itemId(),
          claim.claimedVersion(),
          completed);
    } catch (RuntimeException exception) {
      var failure =
          exception instanceof JobLeaseLost
              ? new SyncFailurePolicy.Failure(Disposition.RETRY, "JOB_LEASE_LOST")
              : failurePolicy.classify(exception);
      boolean recorded =
          switch (failure.disposition()) {
            case ACTION_REQUIRED -> jobs.requireAction(claim, failure.code());
            case RETRY -> jobs.retry(claim, failure.code());
            case FAIL -> jobs.fail(claim, failure.code());
          };
      LOG.log(
          System.Logger.Level.WARNING,
          "Bank sync attempt item_id={0} disposition={1} code={2} recorded={3}",
          claim.itemId(),
          failure.disposition(),
          failure.code(),
          recorded);
    }
  }

  private static final class JobLeaseLost extends RuntimeException {}
}
