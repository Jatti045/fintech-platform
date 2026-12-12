# Show bank import progress in Transactions

Issue or originating request: #55
Type: feature

## Requirements

Display queued, active, failed and completed bank-import states in the ledger. Use shared health data and show completion only after the current ledger can display the refreshed data.

## Acceptance criteria

- AC-1. Show distinct queued and importing messages, including mixed connections.
- AC-2. Failed or attention-required connections offer a way to manage them. A failed ledger refresh can be retried.
- AC-3. Announce updated transactions only after successful refresh and active-scope data. No additional polling is introduced.

## Design and implementation

Implementation and standard architecture review. The existing Transactions header only displays the timestamp of a past sync. The new status component derives grouped states from the Redux bank statuses and the successful page-one refresh from #43. It leaves the existing timestamp visible and points to Profile for connection repair. The page-one and owner guarantees stay with #40 and #43. The component reads store state and creates no timers or requests.

## Verification

Baseline: live main `b5087e5dd59f781916ada824991266e3031642c6`, plus #40 and #43 on this branch. No overlapping open PR was found when implementation started.

- `npx tsc --noEmit --project tsconfig.json` and `npm run lint` passed.
- `npm test -- --runInBand --no-watchman` passed 660 tests in 67 suites on this branch.
- A separate integration worktree combined this branch with #39. TypeScript and lint passed, and the same Jest command passed 661 tests in 68 suites. Coverage includes multiple connections in different states, tapping retry after a failed refresh, and withholding completion until active ledger data is present.

## Risks, rollout and rollback

Stacked on #43. Merge #39 first to establish shared polling, then #40 and #43, retargeting dependent PRs to main after prerequisites. After #43 merges, preview the #55 diff against main and replay only the #55 commit if needed.

## Independent review and disposition

Pending.

### Independent review follow-up

At 8cbd6f6 a successful manual retry removed the error but left the previous refresh marked failed. Record recovery only when the page-one request succeeds and its bank request ID still matches. Exercise both a failed retry and a subsequent successful retry.

The new hook test verifies a failed retry followed by a successful retry. TypeScript, Expo lint and 661 Jest tests passed on this branch.
