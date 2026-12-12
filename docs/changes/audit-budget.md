# Unify Budget screen state and simplify display mapping / Extract the transaction sheet draft lifecycle

Issue or originating request: #48, #49
Type: improvement

## Requirements

- #48 Recheck current `main` and related open PRs. Reproduce inconsistent selection or setup state with staggered responses and identify remaining hook callers after Home cleanup.
- #49 Recheck current `main` and related open PRs. Map create/edit transitions and existing dismissal, reassignment and validation tests. Identify the smallest boundary that reduces coordination complexity.

## Acceptance criteria

- AC-48 Derive the visible list, selected ID and relevant actions from one source. Use synchronous display mapping where needed and preserve currency, month, ordering, search and refresh behavior.
- AC-49 Extract draft lifecycle without changing wire payloads or interaction. Cover reopen, create-to-edit transitions, month bounds, pending submission and draft dismissal.

## Design and implementation

Baseline d7c2ec2. Implementation and architecture review apply.

BudgetContent previously read a report while actions depended on getBudgets. The screen now owns the current report, with synchronous mapping for amounts and dates. The sheet hook owns draft identity, hydration, bounds, picker reset and cancellation of conversion previews. No mutation payload changes.

## Verification

TZ=UTC TypeScript, Expo lint and Jest passed (71 suites, 692 tests). Budget tests use a single report fixture with frame batching disabled and assert no collection fetch. Existing sheet tests exercise reopen, pending saves, dismissal, retry IDs and reassignment. Device keyboard behavior not retested.

## Independent review and disposition

See PR for exact-head review and CI. Pending at submission.

Review found an initial historical date regression. Restored the original in-bounds date and added direct create/edit/create coverage for date, dirty state, amount and currency. UTC TypeScript, lint and 693 Jest tests passed.
