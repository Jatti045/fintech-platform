# Evaluate database enforcement of budget ownership / Verify and tighten financial cache freshness

Issue or originating request: #47, #52
Type: improvement

## Requirements

- #47 Recheck current `main` and related open PRs. Inventory writers and use the existing census on disposable or synthetic data. Check nullable budget IDs, existing constraints, upgrade safety and lock impact.
- #52 Recheck current `main` and related open PRs. Build a deterministic reader/writer race against disposable PostgreSQL and Redis. Identify affected cached views, expected freshness and eviction failure behavior.

## Acceptance criteria

- AC-47 If justified, enforce the owner/budget pair in PostgreSQL via a compatible migration. Demonstrate cross-owner rejection and valid same-owner, null, delete and upgrade behavior. Keep period rules explicit.
- AC-52 Document which views require read-after-write freshness. If reproduced and material, close the race with the smallest suitable design and test owner isolation, cache outages, rollback and the original interleaving.

## Design and implementation

Baseline d7c2ec2. Implementation and architecture review apply.

Manual, import and categorization writers share transactions. V36 checks the owner census, then enforces the pair without changing nullable budgets, deletion or application UTC period rules. Schedule a quiet window for index build and FK validation. Lock acquisition times out after 5s. Abort on a mismatch and reconcile before retrying. Summary and recurring reads reserve the existing key before loading. Successful after-commit eviction removes the lease so a late result cannot overwrite a fresh value. Direct reports remain authoritative. A failed eviction can still leave cached values until the 10 or 15 minute TTL. Use a coordinated rollout to retire old writers.

## Verification

Java 17 ./mvnw -o --batch-mode -Dtest=ArchitectureTest,ArchitecturePolicyTest,FinancialCacheCommitBoundaryTest clean test passed 30 tests. CI runs the PostgreSQL 35→36 mismatch, null, deletion and owner fixtures, and the Redis commit-during-load race. Local PostgreSQL shared memory and Docker were unavailable.

## Independent review and disposition

See PR for exact-head review and CI. Pending at submission.
