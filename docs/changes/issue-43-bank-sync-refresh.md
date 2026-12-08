# Refresh affected ledger and budgets after a successful bank sync

Issue or originating request: #43
Type: fix

## Requirements

Reload the subscribed ledger and budget views after a durable bank synchronization. Keep acceptance or queueing distinct from completion and preserve active filters and session isolation.

## Acceptance criteria

- AC-1. A newly observed successful sync timestamp refreshes subscribed ledger, budget, report and category data. A duplicate observation or accepted job does not.
- AC-2. Ledger uses the page-one replacement from #40. An old load-more request cannot keep removed rows or change active filter results.
- AC-3. Prior-owner completions cannot refresh or update the new session.

## Design and implementation

Implementation and detailed architecture review. The bank-status endpoint already reports the last durable success per connection. The status slice uses these observations and the existing request and session guards. It invalidates dependent server-state tags and uses the shared ledger reset from #40 for each affected active feed. Inactive entries are dropped for fresh loading on subscription. A request-keyed ledger refresh status tracks completion for the Transactions UI.

## Verification

Baseline: live main `b5087e5dd59f781916ada824991266e3031642c6`, plus the #40 dependency. No overlapping open PR was found when this work started.

- `npx tsc --noEmit --project tsconfig.json` and `npm run lint` passed.
- `npm test -- --runInBand --no-watchman` passed 656 tests in 66 suites. Synthetic status tests verify the queued/success boundary, filtered page-one replacement without duplicates or removed rows, budget refresh, and an old owner’s late response.

## Risks, rollout and rollback

Stacked on #40 while its ledger reset PR is open. After #40 merges, replay this issue’s commit on main if needed and retarget this PR. Recheck its range before merging.

## Independent review and disposition

Pending.
