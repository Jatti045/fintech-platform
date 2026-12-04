package com.fintechapp.fintech_api.banking.application.api;

import com.fintechapp.fintech_api.banking.application.ports.SyncJobs.JobClaim;

public interface ProcessSyncJob {
  void process(JobClaim claim);
}
