# Fundleaf backend architecture audit

## A. Executive assessment

Fundleaf's backend is an incrementally modularized Spring Boot monolith. Several read and preference slices implement real inward-owned ports and plain Java policies. The ledger, budgeting, identity and bank integration still depend heavily on shared ORM structures and cross-module services. The architecture can evolve incrementally. A rewrite would risk losing tested behavior around financial writes, provider checkpoints, session revocation and background compensation.

The first priority is the Google sign-in account-binding flaw (S-01). The checkout's valid-token path resolves an existing local account by the token's email claim and issues a local session without establishing that account's linked Google subject. The source confirms the trust-boundary error. Production reachability and affected identities were not tested. Google documents durable subject-based identity. [Google ID token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)

The first financial and bank priorities are the split repair/job transaction (B-03), invalid provider data defaults (F-03), and inconsistent monetary and budget accounting contracts (F-01, F-02, F-04, F-07). The saved tracking ref materially improves Plaid transport isolation and sync fencing. It leaves the split-repair bug and single-provider storage/routing limitations in place.

Privacy and runtime priorities include public health error details (S-02), broad cache deserialization (S-03), stale cache fills after eviction (C-01), and the legacy AI operation's consent lock through network I/O (AI-02). The native Finance Buddy backend endpoint only supplies a release signal. The mobile provider flow and optional server-key monthly insight operation have distinct consent and execution boundaries.

## B. Coverage and verification

| Item                        | Audited baseline                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checked-out code            | Local `main`, `cca5d24aa5186ae71a450b727259be1538a7e297`                                                                                                                                                                                                                                                                                                                                        |
| Banking refactor comparison | Saved `origin/main`, `a40139ce6d0ad614eabd743a4465ad0703587033`, two commits ahead. Audited through a separate Git archive.                                                                                                                                                                                                                                                                     |
| Working tree                | No pre-existing backend/CI edits. A client app version file was already modified, 23 documentation paths were already deleted and the supplied spec was untracked. Historical docs were read at the Git object.                                                                                                                                                                                 |
| Scope                       | 352 tracked backend files, including 206 production Java files and 89 test Java files. Repository evidence also accounts for the backend workflow and 24 baseline repository documentation/README files. The banking comparison covers the 118 changed-path entries.                                                                                                                            |
| HTTP surface                | 69 concrete method and URI combinations including legacy aliases. Other entry points are scheduled polling, webhook delivery, job callbacks and cleanup tasks.                                                                                                                                                                                                                                  |
| Requirement trace           | All 82 numbered specification sections mapped. Thirty-one rows explicitly show a runtime, empirical or per-case verification limit.                                                                                                                                                                                                                                                             |
| Tests                       | Java 17 offline package succeeded for both snapshots. 454 selected tests passed in the checkout and 460 in the tracking snapshot with zero failed, errored or skipped selected cases. Runs cover unit/policy, web-slice and architecture tests.                                                                                                                                                 |
| Verification limits         | Sandbox shared-memory and socket restrictions blocked disposable PostgreSQL. Docker daemon access was unavailable. Full PostgreSQL and Redis integration, source-backed migration execution, actual multi-instance behavior and provider/production outcomes remain unverified. Some lower-risk representations/tests were reviewed at structure/scenario level as identified in the inventory. |
| Scope of edit               | Audit Markdown only. Source, migrations, dependencies, refs, deployment configuration and existing user changes were preserved.                                                                                                                                                                                                                                                                 |

Commands, exact dependency resolutions, runtime limitations and tests appear in [verification and operations](VERIFICATION_AND_OPERATIONS.md). The [coverage matrix](COVERAGE_MATRIX.md), [file inventory](FILE_INVENTORY.md) and [source/test evidence index](SOURCE_EVIDENCE_INDEX.md) provide per-requirement, per-file and per-entry-point traceability.

## C. Architecture scorecard

Scores apply to the primary source revision and the verified evidence available. 0–2 means the mechanism is absent or ineffective across most relevant paths, 3–4 means it works in places and material workflows bypass it, 5–6 means useful architecture coexists with consequential weaknesses, 7–8 means the architecture is applied systematically with bounded exceptions, and 9–10 needs broad enforcement plus representative runtime evidence. These are design judgments rather than test percentages.

| Category                 | Score / 10 | Evidence                                                                                                                                                                                         |
| ------------------------ | ---------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SOLID                    |          5 | Tight, pure policy islands coexist with legacy services combining heterogeneous responsibilities and framework mechanisms. A-01/A-02.                                                            |
| Strategic DDD            |          4 | Domain language and capabilities emerge from usage. Service and shared persistence packages do not enforce context ownership. A-03.                                                              |
| Tactical DDD             |          4 | Explicit refund behavior and pure policies are present. Core records mostly use setters, primitive money and ORM association conventions. F-01/F-04/F-06/D-01.                                   |
| Clean Architecture       |          5 | Feature migrations are meaningful. Legacy dependency direction remains a dominant constraint. A-01–A-05.                                                                                         |
| Ports and Adapters       |          5 | Recurring/reporting/profile ports isolate real paths. Primary banking and several other integrations are concrete. B-01/AI-01.                                                                   |
| Module encapsulation     |          4 | Use-case contracts exist in several islands. Legacy repository access and shared data ownership remain broad. A-03/A-05.                                                                         |
| Context integration      |          5 | Some useful seams exist. Bank transport and financial persistence decisions are coupled while backend and native AI scopes are separate. B-01/B-02/AI-01.                                        |
| Design patterns          |          6 | Effective adapters, typed read ports, caching/decorators, optimistic versions and durable jobs. Legacy factories and direct DAO usage weaken strategic placement. A-03/D-01.                     |
| Use case realization     |          5 | Report, setup, income and historical apply are named operations. Transaction/Budget service paths and web-owned transactions mix abstraction levels. A-01/A-04.                                  |
| API design               |          6 | Explicit REST resources and scoped DTOs. Aliases, ambiguous periods, non-deterministic tied pagination and health semantics reduce contract clarity. API-01/API-02/S-02.                         |
| Persistence              |          6 | Versioned migrations, validated boot, documented locks and durable jobs. Weak cross-owner constraints, floating-point storage and multiple projections. F-01/F-02/F-04.                          |
| Financial correctness    |          5 | Signed refunds, repayment exclusion, atomic budget updates and reconciliation are substantive. Source confirms remaining data validation, mixed projection and association risks. F-01–F-07.     |
| Concurrency              |          6 | Owner locks, generation/lease claims and fenced sync apply demonstrate clear tactics. Repair admission, stale fills and slow AI lock are gaps. B-03/B-07/C-01/AI-02.                             |
| Security and privacy     |          4 | Session revocation, recovery controls and verified webhooks coexist with a critical identity-binding flaw and conditional cache/provider resource risks. S-01–S-05/B-06.                         |
| Testability              |          7 | Real policy isolation, broad regression/test assets, executed selected suites and architecture counterexamples. Infrastructure gates and cross-provider substitutions are incomplete. A-02/O-01. |
| Maintainability          |          5 | Modern feature structure and history documentation help. Cross-context DAOs, legacy service concentration and mixed contracts increase change cost. A-01/A-05/A-06.                              |
| Infrastructure           |          5 | Durable DB workers, multi-stage build and scoped caches. Deployment readiness, full regression CI and operational signals are weaker. O-01–O-03.                                                 |
| Architecture enforcement |          8 | All production output and exact legacy allowances are checked. Runtime and SQL ownership need separate contract tests. A-05/O-01.                                                                |

## D. Current architecture and change evidence

The [implemented architecture report](CURRENT_ARCHITECTURE.md) includes the source/package tree, domain and aggregate diagrams, context map, module dependency graph, runtime/deployment views, current ports and flow sequences. The [banking provider review](BANKING_PROVIDER_REVIEW.md) compares current and refactored banking classes, makes the link and job limitations explicit, and shows provider replacement impact. The [business contracts](BUSINESS_CONTRACTS.md) map API and non-HTTP entry points through conditions, transactions, effects and tests.

## E. Findings register

See all 35 in the [findings register](FINDINGS_REGISTER.md), with stable IDs and evidence anchors. Severity reflects consequences. Confirmed source behavior is distinguished from an observed incident or verified production exposure.

| Immediate review | Reason                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| S-01             | Email-only federation binding can reach the wrong local identity under conditions the current command does not rule out.              |
| B-03             | A successful health update can leave a sync job stalled after failed admission and webhook redelivery.                                |
| F-01, F-03, F-07 | Amount precision/validation, ambiguous provider defaults, and inconsistent income-budget association affect ledger trust.             |
| S-02, S-03, B-06 | Public status/log details, broad cache value trust and provider lookup before webhook authentication belong at controlled boundaries. |
| O-01             | Required integration lanes and readiness/rollback testing are missing from the checked-in workflow.                                   |

## F. Correctly implemented architecture

- **Pure recurring read with an injectable clock and inward dependency.** `recurring/application/GetRecurringPayments.java:10–30` uses `ExpenseHistory` and `Clock`; the JPA adapter maps observations and the caching decorator stays outside the policy. Preserve the structure and keep its detector deterministic.
- **Authoritative repeatable-read report.** `reporting/infrastructure/SnapshotFinancialReports.java:26–46` and `reporting/adapters/persistence/JdbcFinancialFactsReader.java:39–102` coordinate scoped facts rather than exposing raw ORM objects to the client. `reporting/domain/FinancialReportCalculator.java:161–194` reconciles category/day residual rounding deliberately.
- **Atomic staged bank apply and fencing.** `service/PlaidService.java:281–358` rechecks persisted lease and starting cursor before applying changes, commits budget/cursor together and invalidates after commit. Tracking `banking/adapters/persistence/JdbcSyncSequenceStore.java:114–154` adds explicit local connection and owner checks. Preserve both atomicity and the absence of provider I/O inside the write transaction.
- **Durable remote cleanup and session generation.** `service/UserService.java:93–124,161–190` commits local deletion with cleanup intent and changes password with session revocation. `security/JwtService.java:111–119` resolves committed generation. Queues fence completion by the claim owner.
- **Historical rule prechecks, reproducible snapshot and guarded undo.** `categorization/application/ApplyHistoricalRule.java:13–29` validates preview before writes, and `service/CategorizationRuleService.java:295–330` checks all before restoration.
- **Opt-in server AI admission and minimized deterministic facts.** V23 defaults consent off. `service/MonthlyInsightService.java:83–110,116–137` checks consent before the model request, only passes selected financial aggregates rather than creating financial records, and short-circuits an empty month.
- **Executable architecture migration rules.** Production class verification and deliberate counterexamples in `fintech-api/src/test/java/com/fintechapp/fintech_api/architecture/` plus `.github/workflows/architecture.yml` provide a substantive guard. The frozen list is transparent debt.

## G. Justified exceptions

| Exception                                                         | Benefit                                                                                 | Cost / retention decision                                                                                                |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| One shared PostgreSQL database and a cross-root owner write lock  | Atomic financial accounting and straightforward deletion/cleanup.                       | Contention on active owners. Keep until measured and a smaller invariant-safe scope is proven.                           |
| Legacy JPA models inside adapters and named compatibility facades | Small migrations preserve installed clients and regression coverage.                    | More dependency edges and old representations to maintain. Reduce when each slice gains enforceable ownership.           |
| Separate report and compatibility DTO/cache                       | Supports deployed clients while introducing an authoritative query.                     | Duplicate shapes and stale read surface. Preserve stable HTTP contracts and version cache format during transition.      |
| Durable jobs in PostgreSQL                                        | Delivers reliable scheduled work with existing deployment and ownership guarantees.     | Shares DB workload with finance requests. Measure contention before introducing a broker.                                |
| Restrained domain modeling                                        | Small profile/preferences queries and CRUD need fewer objects than money/ledger policy. | Requires judgment and architecture review. Keep simple projection representations and rich invariants only where needed. |

## H–J. Target, change impact and roadmap

[Target architecture and proposed ADRs](TARGET_ARCHITECTURE.md) proposes a modular monolith organized around Ledger/Budgeting, Bank Connections, Identity/Profile, Financial Insights and AI Experiences. Its domain model, exact transaction boundaries, public APIs and compatibility strategy address the registered issues. [Prioritized remediation roadmap](REMEDIATION_ROADMAP.md) covers directed dependencies, estimated effort, alternatives, the current/proposed change impact matrix and acceptance gates.

Illustrative design shapes below describe possible future code. Current source was not modified.

```java
public record Money(BigDecimal amount, Currency currency) {
    public Money {
        Objects.requireNonNull(amount);
        Objects.requireNonNull(currency);
        int minorUnits = currency.getDefaultFractionDigits();
        if (minorUnits < 0) {
            throw new IllegalArgumentException("Unsupported currency");
        }
        amount = amount.setScale(minorUnits, RoundingMode.UNNECESSARY);
    }
}
```

Today transaction amounts and currencies are set independently in `TransactionService.java:323–332`. With a dedicated value, the boundary can enforce precision and currency identity before aggregate operations. Direction, business bounds and intentional conversion rounding belong to separately defined domain rules.

```java
interface BankRepairStore {
    RepairResult repairAndRequestSync(OwnerId owner, ConnectionId connection);
}
```

Today two collaborating calls commit separately. The port contract requires one atomic health/job transition. Transport and storage adapters can implement that requirement without exposing a TransactionTemplate or vendor token.

## K–M. Course assessment, decisions and behavioral contracts

- [SEG 3102 conformance matrix](LECTURE_CONFORMANCE.md) evaluates course concepts separately from additional production engineering tactics.
- [Pending ADRs and design scenarios](TARGET_ARCHITECTURE.md#alternatives-and-pending-adrs) present alternatives, costs, risks and verification measures.
- [Business command and invariant inventory](BUSINESS_CONTRACTS.md) documents expected and observed postconditions, owners, side effects, tests and open product decisions.

## N. Final recommendations

Address identity binding, bank repair atomicity, financial input integrity and production-like regression tests before broad feature expansion. Keep current guarantees around worker leases, signed refunds, debt repayments, repeatable-read reporting and session revocation. Use a phased modular-monolith migration with explicit contracts and decimal financial values as the long-term design. Evaluate new provider abstractions, infrastructure and incurring migration cost against real product or operational needs.

The runtime limits affect confidence in the deployed system and the end-to-end impact of findings. The source audit supports the listed structural failures and fixes. Production configuration, existing financial-data distributions, load capacity and complete integration execution require separate verification.
