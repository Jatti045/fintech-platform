# Define retention for transaction submission receipts / Scope an exact-money migration for one financial write path / Benchmark deep ledger pagination before changing the API

Issue or originating request: #51, #53, #58
Type: documentation

## Requirements

- #51 Recheck current `main` and related open PRs. Trace mobile retry lifetime, receipt payload and deletion contract. Estimate growth with synthetic workloads and determine what an expired retry must do.
- #53 Recheck current `main` and related open PRs. Choose a representative write path and characterize rounding, signs, currency scales, historical FX, refunds and downstream projections.
- #58 Recheck current `main` and related open PRs. Benchmark representative large synthetic owner histories, deep pages, common filters and concurrent inserts. Capture query plans, count cost and duplicate/missing row behavior.

## Acceptance criteria

- AC-51 Document an approved replay and retention contract before expiring data. If implementation is warranted, test duplicate retries, altered payload conflicts, deleted transactions and account deletion, including the retention boundary.
- AC-53 Bring a concrete compatibility design and comparison fixtures to review. Implement the first bounded slice after the money contract is agreed. Preserve historical valuation and installed-client contracts, and test fresh and upgraded data.
- AC-58 Record measured results. If they justify a change, propose or implement a compatible cursor-based path with stable ordering and owner isolation, preserving existing clients.

## Design and implementation

Baseline d7c2ec2. Implementation and architecture review apply.

### Receipt lifetime (#51, decision requested)

The client useTransactionOperation stores one UUID per serialized draft in a memory Map until success or dismissal. A process restart loses it. This does not bound the lifetime of an installed client's HTTP retry. TransactionService.createLocked serializes on the owner and compares the request fingerprint before returning TransactionSubmissionRepository's original TransactionDataResponse. V29 deliberately has no ledger FK. Deleting the row must never make the key reusable. The owner FK cascades on account deletion.

Retain the current account-lifetime contract pending approval. A same-key replay with the same fingerprint returns the original response even after edits or deletion. Different input conflicts. Another owner has an independent key. If snapshot limits become mandatory, propose a nullable timestamp for new receipts only. Keep undated receipts unchanged. At or after an approved UTC cutoff retain a fingerprint tombstone and return 410 for matching retries, 409 for altered input. Never treat an expired key as a new write. Test before, exactly at and after cutoff under the existing lock, including parallel retries, deletion, account purge and old app error handling before enabling. Obtain privacy and product approval for tombstones, the interval and the new status first.

The synthetic 379-byte JSON in contracts.py plus UUID, owner and fingerprint is 495 bytes. Five keyed writes/day across 10,000 owners is 9.03 GB/year before indexes, tuple overhead, backups or compression. This is a scenario, not measured traffic.

### Exact monthly baseline (#53, proposed contract)

IncomeBaselineChange.from accepts finite nonnegative doubles including sub-cent inputs and zero. The API month starts at zero. V6 stores one double per owner and UTC month. Choose only this baseline write, excluding ledger expenses, refunds and FX rewriting. A baseline is expected income, never a receipt. Preserve effective-period lookup including later months until superseded.

Propose an opt-in decimal string in account currency, parsed before binary conversion. Validate nonnegative, finite and exactly representable at the approved currency scale. Reject excess precision instead of silently rounding. Example scales for review are 0, 2 and 3. Reject unknown currencies and values that cannot round-trip through the compatible JSON number. Keep legacy validation and response shape unchanged. A decimal 1.005 at scale two needs a decision even though the old endpoint accepts it.

After approval, add nullable numeric and currency columns, dual-write in the existing owner transaction and clear exact metadata on legacy writes. Leave pre-upgrade rows null. A currency change must use the existing valuation flow and invalidate the exact sidecar until a rate, date and rounding contract exists. Shadow-compare expected income, remaining and percentages at the report boundary before switching reads. Verify empty migration and populated upgrade, rollback, zero, signs, carry-forward, January/December and older clients. Roll back the reader first and disable sidecar writes. Do not reconstruct original precision from historical doubles.

### Ledger pagination (#58) and expanded search (#61)

Copy ledger.mjs to an empty folder and run `npm install @electric-sql/pglite@0.6.3 && node ledger.mjs`. The disposable PostgreSQL WASM build executes the ledger's descending date/id order with the V33 preview index (opposite id direction), 110k synthetic rows across two owners and 1,825 dates. The script prints EXPLAIN ANALYZE with buffers. Single-run milliseconds on this machine follow. These are relative probes without HTTP, ORM or network costs.

| Predicate | Offset | Page | Count |
|---|---:|---:|---:|
| Owner | 0 | 0.855 | 34.133 |
| Owner | 90000 | 88.806 | 27.452 |
| Food | 20000 | 33.641 | 23.933 |
| Market contains | 10000 | 34.693 | 31.444 |
| Market, December 2025 UTC | 0 | 0.785 | 0.720 |

The index scan consumed 56 versus 90,072 rows before the first and deep limits. A committed insert between reads repeated row 50 and displaced row 100 from the first two pages. This interleaving models two snapshots, not simultaneous sessions. Keep default search monthly. A broad search needs explicit user demand and pagination design.

Propose a separate opt-in cursor endpoint retaining the existing page/count endpoint. Authenticate each request and bind a signed opaque cursor to owner, normalized filters, direction, version and final (UTC timestamp, id). Reject a changed scope. Use a matching DESC/DESC index, strict tuple less-than, fetch limit plus one, and omit totals unless requested. Recheck both directions and ties with real PostgreSQL plans before adding an index. Newer inserts appear on restart. Date-changing edits still require a restart for a consistent traversal. Never reuse the rule-preview order.
Recorded growth estimates, decimal compatibility cases, PostgreSQL query plans and a cursor proposal. No expiry, migration, index or wire change. Approval for receipt retention and exact money remains outstanding.

## Verification

python3 docs/benchmarks/contracts.py passed eight comparisons. node ledger.mjs on PGlite 0.6.3 reproduced offset drift with a committed insert and measured page and count costs. Native concurrent load was unavailable.

## Independent review and disposition

See PR for exact-head review and CI. Pending at submission.
