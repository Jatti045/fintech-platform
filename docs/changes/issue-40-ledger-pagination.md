# Filter and reset ledger pagination consistently

Issue or originating request: #40
Type: fix

## Requirements

Apply income and directional transfer filtering before the server count and page. Reset the ledger to page one on scope changes and completed writes, and await a real page-one request on refresh.

## Acceptance criteria

- AC-1. The optional ledger kind narrows both rows and counts before paging without changing existing unfiltered or type-filtered requests.
- AC-2. A new period, filter, or debounced search subscribes from page one and shows only its own results.
- AC-3. Pull-to-refresh and successful data mutations replace accumulated pages from the authoritative first page. Earlier in-flight appends cannot restore removed rows.

## Design and implementation

Implementation and detailed architecture review. Before the change, income and transfer direction were applied after the server page. Scope changes reset a shared local page number after rendering, and refresh of a higher page returned immediately. The server retains owner scoping, exact definition of categorized ledger rows, and date-plus-ID ordering. The UI subscribes to active query scope and reads backend pagination for load-more while sharing an explicit first-page replacement with mutation lifecycles.

## Verification

Baseline: live main `b5087e5dd59f781916ada824991266e3031642c6`. No overlapping open PR was found when this work started.

- `npx tsc --noEmit --project tsconfig.json` and `npm run lint` passed.
- `npm test -- --runInBand --no-watchman` passed 654 tests in 66 suites. The new cases cover pull refresh waiting for the authoritative page, aborted late appends, and session rollover before reset completes.
- Java 17 `./mvnw --offline --batch-mode -Dtest=ArchitectureTest,ArchitecturePolicyTest clean test` passed 28 tests. The existing read query moved to the ledger adapter because adding the predicate to the legacy service would grow prohibited edges. Only displaced legacy exception entries were removed.
- Added a real PostgreSQL integration test for kind, count, legacy type, and owner scoping. The local sandbox denied PostgreSQL shared memory setup and the Docker daemon was unavailable, so that test awaits CI.

## Risks, rollout and rollback

The optional request parameter preserves older clients. Deploy the server before the updated mobile client so the server can honor the additional filter.

## Independent review and disposition

Reviewed issue #40, this record, the full diff and CI at implementation head `6c4d21759affc1037602e6f06fd5b0b24d9de041`. CI passed, including the added PostgreSQL integration test. The PR is **blocked** by two findings:

1. **P2 — Offline ledger cache scope leak.** `client/store/api/cachePersistence.ts` treats a first page as unfiltered without checking `arg.ledgerKind`. A first page filtered to income or transfers can be saved as the unfiltered snapshot and hydrated for the default ledger query. Add the missing scope check and regression tests for each ledger kind.
2. **Architecture — Adapter depends on legacy service.** `TransactionLedgerReader` imports `TransactionService` to map query results. This makes the driven query adapter depend on a mixed legacy service. Move the mapping to an inward-owned, framework-free component or otherwise remove the adapter-to-service dependency.

Disposition: do not merge until both findings are addressed, the updated diff is independently reviewed, and CI passes on that revision.

### Remediation of 97d1436

The snapshot predicate now rejects all three ledger kinds. The parameterized persistence regression also retains the category case. The ledger reader accepts a projection function and maps rows inside its read transaction. Only the composition root selects the existing write-side projection, keeping one wire representation without a service dependency in the query adapter. No legacy exceptions were added.

Local verification passed TypeScript, Expo lint, all 657 Jest tests and 40 Java 17 tests using ./mvnw --offline --batch-mode -Dtest=ArchitectureTest,ArchitecturePolicyTest,TransactionServiceTest clean test. Full database verification runs in CI.
