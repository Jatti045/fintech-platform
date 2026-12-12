# Centralize bank-status polling

Issue or originating request: #39
Type: fix

## Requirements

Keep one foreground bank-health subscription scoped to the signed-in owner. Preserve launch, foreground, and attention checks while avoiding overlapping periodic requests.

## Acceptance criteria

- AC-1. Mounting a bank-health consumer does not create a timer.
- AC-2. Queued and importing items use one five-second poll while active. Retry and repair attention retains the thirty-second cadence.
- AC-3. Polling pauses in background and cleans up on owner change and unmount. Concurrent status callers share the in-flight request for the current session. A completed manual retry or reconnect requests an authoritative follow-up after any earlier read.

## Design and implementation

Implementation and standard architecture review. Previously each health consumer scheduled its own five-second timer while the banner separately scheduled attention checks. The signed-in tabs layout now owns the recurring lifecycle. The existing store request guard remains authoritative for stale results.

## Verification

Baseline: live GitHub main `b5087e5dd59f781916ada824991266e3031642c6`. No overlapping open PR was found at implementation start.

- `npx tsc --noEmit --project tsconfig.json` passed.
- `npm run lint` passed.
- `npm test -- --runInBand --no-watchman` passed 653 tests in 67 suites, including foreground, pending cadence, overlap suppression, completion and teardown. Watchman was disabled due to sandbox permissions.

## Independent review and disposition

Independently reviewed against issue #39, this change record, the complete diff, and the PR head `b8676dfe9c911f64f5ee5992cb1f7c0bae21c940`. No merge-blocking correctness or architecture findings remain. The centralized foreground lifecycle and in-flight request coordination preserve owner scoping; coverage exercises scheduling, overlap, completion and teardown. Disposition: merge-ready, subject to current-candidate required checks.
