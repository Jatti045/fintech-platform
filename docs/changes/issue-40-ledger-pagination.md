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

Pending.
