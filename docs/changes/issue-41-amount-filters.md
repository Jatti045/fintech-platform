# Validate transaction amount filters

Issue or originating request: #41
Type: fix

## Requirements

Validate transaction bounds once and use the same effective minimum and maximum in the server request and display refinement. Show actionable feedback for malformed values and inverted ranges.

## Acceptance criteria

- AC-1. Blank is unbounded, zero stays zero, signed amounts are allowed, and either decimal separator works for cents.
- AC-2. Nonfinite values, JavaScript numeric syntax, grouping separators and inverted ranges show actionable feedback. An invalid range is not applied.
- AC-3. A valid range produces identical request and display bounds.

## Design and implementation

Implementation and standard architecture review. The existing screen and display hook independently convert malformed input into zero. The screen now parses the drafts once and sends validated numeric values to both consumers. Invalid drafts preserve the other ledger filters. The reporting currency and transaction amount semantics are unchanged.

## Verification

Baseline: live main `b5087e5dd59f781916ada824991266e3031642c6`, plus the #40 dependency. No overlapping open PR was found when implementation started.

- `npx tsc --noEmit --project tsconfig.json` and `npm run lint` passed.
- `npm test -- --runInBand --no-watchman` passed 666 tests in 67 suites. The new tests cover both decimal separators, zero, blank, negative values, invalid syntax and inverted ranges. The screen-level test observes the invalid-value message and the exact request bounds.

## Risks, rollout and rollback

This PR is stacked on #40 because both changes update the filter scope and the Transactions hook. After #40 merges, replay this issue’s commit on main if needed and retarget this PR.

## Independent review and disposition

Pending.
