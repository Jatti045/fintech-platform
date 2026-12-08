# Remove the redundant Home budget request

Issue or originating request: #44
Type: performance

## Requirements

Remove the independent budget collection load and refresh from Home. Keep the Home BudgetOverview driven by the selected month’s financial report.

## Acceptance criteria

- AC-1: Home mount, month navigation and pull-to-refresh issue no budget collection request.
- AC-2: Report data continues to refresh after budget mutations and the bank-sync cache invalidation path.

## Design and implementation

Standard architecture review. Home is the only production consumer of useHomeScreen. Its BudgetOverview takes the financial report directly and never reads displayBudgets. Budget adapters and budget screen subscriptions are unchanged. Baseline is GitHub main b5087e5. The Home integration harness now observes query updates directly with RTK frame batching disabled, matching the hook harness. Production store configuration stays unchanged.

## Verification

AC-1 and AC-2 are covered by the Home hook tests. The tests assert no budget collection request during mount, month selection or manual refresh, and confirm report updates after a budget edit and bank-sync report tag invalidation.

- `./node_modules/.bin/tsc --noEmit --project tsconfig.json` passed.
- `CI=1 npm run lint` passed.
- `CI=1 npm test -- --runInBand --watchman=false` passed (66 suites, 652 tests).
- Combined with #42 and #56 in an isolated worktree, the Home suite passed (8 suites, 68 tests).

## Independent review and disposition

Pending.
