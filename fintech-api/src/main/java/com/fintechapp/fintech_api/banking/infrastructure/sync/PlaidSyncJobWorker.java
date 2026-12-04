package com.fintechapp.fintech_api.banking.infrastructure.sync;

import com.fintechapp.fintech_api.banking.application.api.ProcessSyncJob;
import com.fintechapp.fintech_api.banking.application.ports.SyncJobs;
import java.util.concurrent.Semaphore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.TaskExecutor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Claims durable jobs from PostgreSQL and executes them with lease fencing. */
@Component
public class PlaidSyncJobWorker {
  private static final Logger logger = LoggerFactory.getLogger(PlaidSyncJobWorker.class);
  private final SyncJobs jobs;
  private final ProcessSyncJob sync;
  private final TaskExecutor executor;
  private final Semaphore slots;

  public PlaidSyncJobWorker(
      SyncJobs jobs,
      ProcessSyncJob sync,
      @Qualifier("plaidSyncWorkerExecutor") TaskExecutor executor,
      @Value("${app.plaid.sync.worker-concurrency:2}") int concurrency) {
    this.jobs = jobs;
    this.sync = sync;
    this.executor = executor;
    this.slots = new Semaphore(Math.max(1, concurrency));
  }

  @Scheduled(
      fixedDelayString = "${app.plaid.sync.worker-poll-ms:500}",
      initialDelayString = "${app.plaid.sync.worker-initial-delay-ms:0}")
  public void processOne() {
    while (slots.tryAcquire()) {
      SyncJobs.JobClaim claim;
      try {
        claim = jobs.claimNext().orElse(null);
      } catch (RuntimeException ex) {
        slots.release();
        logger.error("Could not claim durable Plaid sync job ({})", ex.getClass().getSimpleName());
        return;
      }
      if (claim == null) {
        slots.release();
        return;
      }
      try {
        executor.execute(() -> {
          try {
            sync.process(claim);
          } finally {
            slots.release();
          }
        });
      } catch (RuntimeException rejected) {
        slots.release();
        jobs.retry(claim, "EXECUTOR_REJECTED");
        return;
      }
    }
  }
}
