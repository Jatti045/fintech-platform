# Design a review queue for uncategorized imports / Add budget and spending drill-down to Transactions / Make transaction search scope explicit and evaluate multi-month search / Evaluate and add date-range CSV export

Issue or originating request: #59, #60, #61, #62
Type: improvement

## Requirements

- #59 Recheck current `main` and related open PRs. Confirm the product definition of uncategorized, characterize existing bulk and preview flows, and check owner, period and imported-row constraints.
- #60 Recheck current `main` and related open PRs. Check existing navigation and confirm report category identifiers match ledger filter semantics, including refunds and transfer exclusions.
- #61 Recheck current `main` and related open PRs. Review the existing date-bound request options and validate how users interpret current search. Measure an expanded search on synthetic data.
- #62 Recheck current `main` and related open PRs. Verify existing export support, define date boundaries and field semantics, and check typical file sizes and download/sharing behavior.

## Acceptance criteria

- AC-59 If the gap is confirmed, provide explicit multi-select and a category/budget-impact preview. Verify ownership, pending or changed rows, atomicity or clear partial-failure behavior, and reporting refresh.
- AC-60 Pass the selected month and category into Transactions, preserve an obvious clear/back path, and verify the rows match the source card under the same period and financial rules.
- AC-61 Label the current month scope. If date-range or all-history search is justified, deliver it with explicit bounds, clear empty states, correct counts, stable paging and month-boundary tests.
- AC-62 If viable, generate an owner-scoped export with original amount/currency, recorded account-currency amount, direction, transfers and refunds. Preserve amounts exactly, handle CSV escaping and spreadsheet formulas safely, and test authorization and date edges.

## Design and implementation

Baseline d7c2ec2. Implementation and architecture review apply.

### Scope decisions

- AC-59. Historical rules preview all matches, so they cannot safely represent an arbitrary selection. ClassificationPolicy and PlaidCategoryFormatter use Uncategorized and Other respectively. Offer both as candidates rather than inferring intent. Require a posted imported expense, no transfer, rule, legacy or user override. Preview the target category and signed impact per row before writing. Re-read under the existing owner lock, compare the PostgreSQL row revision and authorize the destination within the same UTC month. Apply through the existing edit contract in a single transaction. Do not change future rules. The newest 100 are offered per month with up to 25 per commit.
- AC-60. Spending groups by normalized category, budget usage by ID. Use the respective dimension, include expense credits and exclude movements. The calendar stores a transient scope that is dropped by session reset or a period change.
- AC-61. Existing date bounds intersect the selected month. The synthetic benchmark in PR #76 measured 31.4 ms for the broad text count versus 0.72 ms for December. Keep search scoped to the labeled month pending user evidence and stable pagination. No usability study was conducted.
- AC-62. The paged list cannot guarantee a consistent export during imports. Use one ordered query with an inclusive UTC date range, up to 366 days and 5,000 records. A 200-byte row would give about 1 MB at the cap. Preserve signed stored numbers as round-trippable decimal strings, with empty cells for missing original values. Quote textual fields, escape quotes and guard spreadsheet operators. The temporary cache file is removed when sharing settles. Shared copies leave the app's control. A new native build is required for expo-sharing. Deploy the backward-compatible API before distributing that build.
Adds explicit monthly search scope, spending drill-down from budgets and monthly details, an opt-in review queue for posted fallback categories and authenticated CSV export. The record explains bounds, selection and financial semantics.

## Verification

Java 17 architecture gates passed 28 tests. TypeScript, Expo lint and TZ=UTC Jest passed 695 tests. CI exercises owner isolation, date edges, pending selections, spend filters and atomic edits on PostgreSQL. Native sharing and on-device flow remain unverified.

Integration with main at c1050fb preserves the budget report fixtures from #75 and the dependency pruning and Android bundle check from #74. The merged package manifest and lockfile agree, including the direct Expo file-system and sharing dependencies. GitHub Actions verifies the combined revision before merge.

## Independent review and disposition

Review at da7d99a found that the JDBC query adapter owned bulk-review authorization,
selection checks and write orchestration. ApplyImportReview now owns the policy and
its contracts. LedgerTools supplies the same owner-scoped SQL and LedgerImportReview
keeps validation and existing transaction edits in one Spring transaction. The HTTP
adapter still maps invalid, stale and unauthenticated requests to 400, 409 and 401.
Seven local use-case checks passed with Java 17 source and target settings, including
owner and destination rejection, stale or duplicate rows, and validation before edits.
See PR for the follow-up verification and exact-head review.
