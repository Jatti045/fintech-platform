# Audit progress

## Baseline and resume instructions

The complete 2,496-line specification is [ARCHITECTURE_AUDIT_SPEC.md](../../ARCHITECTURE_AUDIT_SPEC.md). SHA-256 is `b47d09144a68f697a87980ae53594ff131c8b71ae199c870e570515b21afd224`. Resume by reading it, this tracker, the [coverage matrix](COVERAGE_MATRIX.md), the [inventory](FILE_INVENTORY.md), and the [findings](FINDINGS_REGISTER.md).

- Primary baseline is the checked-out `main` at `cca5d24aa5186ae71a450b727259be1538a7e297`. The scoped backend and workflow had no working-tree changes. The spec was untracked, `client/app.json` was modified, and 23 tracked documentation paths were deleted in the working tree. Read historical architecture documents from Git objects. Preserve the status of all those paths.
- The local tracking ref `origin/main` is at `a40139ce6d0ad614eabd743a4465ad0703587033`. It contains the banking refactor and merge two commits ahead. Review the refactor as a separate comparison from a temporary Git archive. This records what changes with the refactor without updating any refs or mixing line numbers. No network fetch was used to establish this baseline.
- Per the explicit execution request, the canonical master will be `docs/audits/fintech-api/ARCHITECTURE_AUDIT.md`. The specification's suggested path will point to the canonical report.
- Scope is the tracked backend and relevant CI and architecture documents, with client reads limited to contract evidence. Ignored local configuration, build products, and deployment credentials are outside the audit.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Specification, baseline, inventory, local verification setup | Complete |
| 1 | Current structure, boundaries, API, DDD and design principles | Source review complete, limits documented |
| 2 | Ledger, budgets, rules, reporting, persistence and financial invariants | Source review complete, limits documented |
| 3 | Banking workflows, Plaid refactor comparison, jobs, concurrency and recovery | Source review complete, limits documented |
| 4 | Identity, authorization, privacy, AI, other providers and caches | Source review complete, limits documented |
| 5 | Build, deployment, test review, architecture enforcement and verification | Source review complete, limits documented |
| 6 | Target design, change impact, ADRs and roadmap | Complete |
| 7 | Secondary evidence and completeness review | Complete |

No verification result has been inferred from passing CI or from previous documentation.

## Phase 0 checkpoint

- Complete specification read in numbered chunks. The 82 section rows are registered and the initial inventory contains 352 backend files, one CI workflow, the root README and 23 historical documentation files.
- Prescriptive documents are readable from `HEAD` despite their pre-existing deletion in the worktree. The conventions specify one Maven module/deployment, feature layers, inward dependencies, explicit public APIs and an exact ArchUnit legacy baseline. Their historical test totals are background only.
- Snapshots were created under `/tmp/fundleaf-audit.JSgt2n/{primary,tracking}`. No untracked environment files were copied. Test reports are in each snapshot's `fintech-api/target/surefire-reports`.
- Offline Maven, JDK 17, an explicit local Byte Buddy agent and source-discovered non-integration test selection produced 454 primary and 460 tracking passing tests, zero failures, zero errors, zero skips, and successful packaging in both snapshots. First attempt encountered Mockito self-attachment and inadvertently selected a PostgreSQL characterization test. The corrected run preloaded the agent and excluded integration paths.
- PostgreSQL 18 local initialization failed at the sandbox's System V shared-memory permission. Docker had no accessible daemon. Healthy Redis and PostgreSQL-backed verification remain pending alternative isolation checks. No configured application database was accessed.

Phase 0 is complete. Phase 1 route and boundary inspection is underway, overlapping Phase 2 because ledger responsibility and financial behavior share implementation. Do not infer per-file completion from an inventory row, a successful test run, or a static index.

## Phases 1–4 checkpoint

- Recorded the initial structural and API findings (A-01–A-03, API-01–API-02), ledger findings (F-01–F-05), banking comparison (B-01–B-05), and identity, privacy, caching and AI findings (S-01–S-04, C-01, AI-01–AI-02).
- Traced controller and use-case implementations, finance projections and shared owner locking. Trace notes, exhaustive route rows, granular coverage and inventory associations still need consolidation.
- Verified Google identity binding expectations and Plaid pagination/replay semantics against official provider documentation. Identified a real partial-commit path affecting bank repair in both snapshots.
- Remaining cross-checks include lifecycle and migration details, individual source and test bookkeeping, other external adapters, deployment and architecture enforcement. Test results from the isolated build remain valid for the selected suites only.

## Phase 5 checkpoint

- The current implementation, banking comparison, all HTTP method/URI combinations, business contracts, persistence and deployment verification now have supporting reports.
- JDK 17 isolated results are 454 tests across 45 primary suites and 460 tests across 49 tracking suites. The architecture checks account for 26 and 27 tests respectively. Offline dependency resolution, bytecode extraction and Compose configuration parse passed.
- Direct Java checks validated floating point drift and the public income record's negative constructor case. Fresh PostgreSQL, healthy Redis, Docker runtime and full integration remain blocked by local sandbox/runtime capabilities. No service or production credential was used to work around that boundary.
- Remaining work is proposed design, ADRs, remediation, the per-requirement conformance ledger and the secondary review. Latest additional findings cover scoped rule scan cost, imported edits, runtime health, architecture enforcement transition and provider webhook availability.

## Phase 6 checkpoint

- [Target architecture](TARGET_ARCHITECTURE.md) includes the bounded contexts, glossary, aggregates, public APIs, ports, proposed transaction realization, runtime and quality scenarios. Seven ADRs are proposed and pending approval.
- [Remediation roadmap](REMEDIATION_ROADMAP.md) maps findings to safety gates, compatibility, implementation dependencies and acceptance criteria. Immediate fixes and evidence for postponing larger options are explicit.
- Phase 7 will recheck finding anchors, route counts, migration and source/test inventory, links, status, asserted verification and all package scopes against the two Git objects.

## Phase 7 secondary review and handoff

- Re-read the route annotations, versioned migration guard, Plaid job state writes, owner-lock/lease predicates, provider parser defaults, auth binding and current bank adapter registrations against both references. Added two findings on the secondary pass. F-07 compares the V15.1 income rule with manual create/update. B-07 covers the health flag written independently of the fenced financial commit.
- Reconciled all 377 primary tracked relevant/adjacent paths and the supplied spec in the file inventory, plus 118 tracking-ref delta entries. The two excluded narrative files are frontend-oriented. The inventory records whether each test was directly reviewed, indexed or executed and whether a source item received deep workflow versus boundary review.
- Checked all 82 numbered sections and the A–N deliverable structure. All numbered requirements carry an evidence or disposition row. Course conformance reflects the provided specification. No independent course files were available.
- Checked the Markdown links, stable finding references, route and compiled test counts, and 314 source line anchors for existence/bounds. Corrected the spelling of a source path, one SQL line-bound reference and a note about the compared snapshot. Checked each tracking-only finding against its labelled snapshot. No tracked source, migration, dependency, deployment file or pre-existing tracked edit changed.
- The source review and second pass are complete at the depth listed in the file inventory. The full live-system verification is incomplete. The genuine environmental blocker is lack of an isolated PostgreSQL and Redis runtime under the available sandbox. This blocks full integration, migration replay, runtime race reproduction and production assurances. Reproduce those from a disposable test environment if the audit moves into execution. Start with S-01, B-03, F-07 and the F-01/F-03 characterization work in the roadmap.
