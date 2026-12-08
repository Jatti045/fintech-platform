# Remove the unused BudgetPulse component

Issue or originating request: #45
Type: refactor

## Requirements

Remove the orphaned budget score component and stale mentions while preserving the active Transactions animation.

## Acceptance criteria

- AC-1: No runtime source uses the old budget score component.
- AC-2: Transactions retains its animated amount support.

## Design and implementation

Standard architecture review. A repository-wide symbol, import and filename search found only the component itself and an old test comment. Home renders BudgetOverview from the report. FlowHeader still uses react-native-animated-numbers. Baseline is GitHub main b5087e5.

## Verification

AC-1: Repository-wide symbol and route searches show no callers or barrel exports. AC-2: FlowHeader, the package dependency and the Jest mock remain in place. Home and Transactions suites pass.

- `./node_modules/.bin/tsc --noEmit --project tsconfig.json` passed.
- `CI=1 npm run lint` passed.
- `CI=1 npm test -- --runInBand --watchman=false` passed (66 suites, 652 tests).

## Independent review and disposition

Pending.
