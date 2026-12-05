# Implemented architecture

Scope is checked-out `cca5d24`. Tracking comparison is [BANKING_PROVIDER_REVIEW.md](BANKING_PROVIDER_REVIEW.md). Java paths below are under `fintech-api/src/main/java/com/fintechapp/fintech_api`.

## Prescriptive versus descriptive

The baseline Git object for `docs/architecture/clean-architecture-conventions.md` defines one Maven module/deployment, new feature-layer packages, inbound public operations, inward-owned ports, technology-free policy and frozen legacy edges. The earlier architecture assessment and individual slice decisions describe migration, not a claim that all legacy packages satisfy Clean Architecture. The working copy already had these historical documents deleted. `docs/transaction-categorization-rules.md` describes its historical pre-Flyway implementation. Current Flyway wiring is authoritative at `config/DatabaseMigrations.java:13–39` and `fintech-api/src/main/resources/application.properties:15–23`.

| Top-level package | Implemented responsibility or subpackages | Boundary observation |
| --- | --- | --- |
| application root, `config` | Spring boot and DI, HTTP clients, JWT/CORS policy, caching, task execution, Flyway | Composition mostly outer. Some services import config directly. |
| `controller`, `dto`, `exception` | REST driving adapters, transport schemas for auth/budget/common/financialSummary/insight/plaid/recurring/rules/transaction/user, global error mapper | Compatibility envelopes and patterns vary. Plaid and health read persistence details. |
| `model`, `repository` | ORM rows, Spring Data queries and SQL transaction replay | Public setters and entity associations admit states that services are responsible for validating. |
| `service` | Ledger, budgets, classification, bank integration, identity, profile, recovery, report compatibility, retries, caching and integrations | Dominant coordination and policy layer with many outward dependencies. |
| `security` | REST principal, token crypto and session check, forwarded client source | Spring request adapter and database-backed session policy. |
| `ai`, `buddy.infrastructure.web` | Server text completion port and adapter, mobile pilot release availability | Different processing systems and consent boundaries. |
| `categorization` | Domain calculation, historical apply orchestration, legacy transaction/journal adapter | Policy extraction exists. Several rules operations and journal mapping remain in legacy. |
| `accountsetup`, `currencyupdate`, `incomeupdate`, `incomeprofile` | Each contains application, domain, adapters.persistence and infrastructure configuration/web | Independently instantiable use cases, shared underlying profile and finance data. |
| `reporting` | application and ports, domain calculator/results, JDBC read adapter, transaction compatibility wrapper | Stronger policy boundary with one legacy outward result/consumer seam. |
| `recurring` | application, domain/repositories, adapters.persistence, infrastructure configuration/cache/web | Tested pure detector and explicit read port. |
| `shared.domain` | Currency-change decision | Small shared contract with owner-update semantics. |

Executable bytecode comparison using `jdeps -q -verbose:class -filter:none target/classes` and deduplication of nested-class edges produced 632 internal class dependency pairs across 52 top-level package relationships at the primary snapshot, and 762 across 57 at the tracking snapshot. At the primary commit the highest cross-package counts were `service → model` 58, `service → dto` 55, `controller → dto` 52, and `service → repository` 51. User has 36 source classes referencing its compiled type, followed by AuthenticatedUser (31), UserRepository (26) and TransactionRepository (19). The numbers indicate concentration. They include generated and DTO references and do not measure quality or runtime invocation. Two coarse mutual edges are `service ↔ categorization` and `service ↔ reporting`, with `service ↔ banking` added on tracking.

```mermaid
flowchart TD
    MOBILE["Fundleaf client"] --> HTTP["Spring MVC and security"]
    BANK["Plaid"] -->|"signed webhooks"| HTTP
    HTTP --> USE["Legacy services and typed operations"]
    USE -->|"JPA and JDBC"| PG["PostgreSQL"]
    USE -->|"owner-scoped cache"| REDIS["Redis"]
    USE -->|"HTTP / SMTP"| EXT["Plaid, Google, FX, AI, images and mail"]
    MOBILE -->|"native Buddy traffic"| CHAT["ChatGPT"]
```

The current code has a layered monolith with partial hexagonal slices. The application's business outcome is monthly personal spending and budgeting with imported or manual financial events. The main stakeholders are account owners and operators. Bank data, AI, exchange rates, OAuth, images and SMTP belong to the surrounding system.

## Context map and ownership

Contexts are reconstructed from actual data and decisions. The current rows, joins and class dependencies are shared. Each proposed enforcement boundary is in the target architecture.

| Logical context | Subdomain and classification | Current owner/data and language | Integration and change pressure |
| --- | --- | --- | --- |
| Ledger and categorization | Core. Expense, income, credit, transfer, classification precedence and pending lifecycle materially determine trustworthy spending. | `Transaction`, `CategorizationRule`, `RuleApplication`, `PendingClassificationHandoff`; transaction/classification/rules/ingest services | Tight synchronous coupling to Budget. Supplier to Reports/Buddy. High business-change rate. |
| Budget and planning | Core. Per-month per-category spending limits, manual and inferred budgets, suggested limits and expected income. | `Budget`, `UserMonthlyIncome`; BudgetService, suggestion service, income profile/update | Shared owner and transaction records. High change rate for allocation and reporting. |
| Bank connections and import | Supporting. Private access gating, link, repair, credentials, checkpoints and import delivery. | `PlaidItem`, job/revocation/attempt rows and integration metadata, without separate durable financial account entity. There is no independent persisted bank balance model. | Plaid is upstream Open Host Service. Primary integration mostly conforms to Plaid; tracking adds an ACL. Moderate/high contract change. |
| Financial insights | Core for trustworthy reporting, supporting for recurring detection or AI explanation. | Reporting calculator, recurring detector, read projections, summary/insight services; recurring schedules are inferred, no bill aggregate. | Customer of ledger and planning. Shared schema read adapter, deterministic projections. Medium change. |
| Identity and profile | Generic authentication plus supporting account preferences and setup. | `User`, reset tokens, versions, profile picture references, currency, setup status, consent | Google/SMTP/Cloudinary upstream. User row is a de facto shared serialization point. Stable credentials, medium profile change. |
| Finance Buddy | Supporting capability that explains data. | Backend serves availability and separately hosts optional legacy insight generation; user account/session and model state for native Buddy are outside backend ownership. | Separate Ways between native ChatGPT flow and server completion. Legacy insights consume the report upstream. |

Partnership/shared-kernel coupling exists informally between Ledger and Budget because their stored representation is jointly maintained. Reporting reads produce a useful Customer–Supplier relationship conceptually, but storage joins are the actual contract. Plaid and OpenAI-compatible endpoints expose Open Host Services. The primary Plaid integration is mostly Conformist with partial local translation. There is no runtime event broker, separate provider domain database or shared schema between providers and Fundleaf. `shared.domain.CurrencyChange` is a deliberate common policy. `CategoryNormalizer` and DTO packages are common code, with their business ownership split across legacy callers.

## Domain model and consistency

```mermaid
erDiagram
    USER ||--o{ TRANSACTION : owns
    USER ||--o{ BUDGET : owns
    USER ||--o{ INCOME_BASELINE : configures
    USER ||--o{ BANK_ITEM : connects
    USER ||--o{ RULE : defines
    BUDGET o|--o{ TRANSACTION : assigned_to
    BANK_ITEM ||--o| SYNC_JOB : schedules
```

```mermaid
flowchart TD
    WRITE["User row lock"]
    WRITE --> TX["Transaction row"]
    WRITE --> BUD["Budget and spending row"]
    WRITE --> RULE["Rule and journal rows"]
    WRITE --> ITEM["Bank Item and checkpoint"]
    ITEM --> JOB["Separate job claim transaction"]
```

The current consistency set is defined by services, database transactions and owner locks. ORM ownership is `model/User.java:82–93`, `model/Budget.java:72–77` and `model/Transaction.java:143–149`. These relations permit navigation and do not define aggregate membership. User and budget collections are unprotected through generated setters. Identity is database-generated string UUID where configured. The entities do not supply a consistent value-based equality policy, so code normally uses IDs and managed instances. `Transaction.isExpenseCredit` is useful behavior, but assignment, sign, lifecycle and category state can still be set independently. `User` includes account preferences, AI consent and an optimistic update version. Large user-owned collections are not one domain aggregate.

| Root hypothesis in current code | Internal state, ownership and persistence | Current invariant mechanism |
| --- | --- | --- |
| Transaction | Independently persisted JPA/JDBC ledger row. References owner, optional budget, migration-era category/pending metadata and provider IDs. | Owner lock and scoped lookup, amount/date/category validation in service, unique Plaid identifier, signed expense-credit convention. |
| Monthly budget | Independently persisted owner/category/month limit and derived spending row. | Owner lock, application month/ownership guards, case-insensitive uniqueness, DB deltas/recalculation. |
| Categorization rule | Owner-owned rule, revision and matching boundary. Journal and handoff have separate storage and lifecycle. | Owner lock, revision and preview fingerprint; undo guards before mutation. |
| Bank Item | Credential, health, cursor, bounded processing leases. Job, attempts and revocations have their own delivery cycles. | Owner/Item locking, job leases, cursor fencing, outbox and FK cascade. Repair transition has a split write. |
| Identity and setup profile | User identity, credential, session version, currency, setup and preference fields. Income baselines and recovery token rows are separate. | Unique email, owner-scoped transactions, version checks and DB locks. Explicit federation subject is missing. |

The owner lock is practical because several invariants cross transaction, budget, owner currency and category state. Cross-aggregate transaction atomicity is justified for the initial target. An unbounded aggregate graph or eventual budget consistency would add risk without a measured requirement. A pure reporting policy and recurring heuristic are domain services. `BudgetService` and `TransactionService` are application transaction scripts with business decisions mixed in. Provider, email and cache implementations are infrastructure services. No explicit domain-event publisher or listener was found. Transaction synchronization callbacks and webhook delivery are respectively technical lifecycle callbacks and inbound integration events. PostgreSQL job tables convey durable processing intent. Direct calls are appropriate for synchronous calculation and validation.

## Existing port and adapter inventory

| Contract and ownership | Clients, implementations and shape | Substitution and limits |
| --- | --- | --- |
| GetRecurringPayments, recurring application. ExpenseHistory, recurring domain. | RecurringPaymentController → CachedRecurringPayments → GetRecurringPayments, then `findSince(String,Instant)` via JpaExpenseHistory. | Pure query logic with Clock. DAO shape stays in adapter. Caching is outer. |
| GetFinancialReport and FinancialFactsReader, reporting application. FinancialReportService, legacy service. | FinancialReportController, FinancialSummaryService and MonthlyInsightService use SnapshotFinancialReports. `findActor(String)`, `read(String,YearMonth)` use JdbcFinancialFactsReader. | Inner data and money calculations test without Spring. Legacy seam carries AuthenticatedUser, JPA User and response DTOs. |
| GetMonthlyIncomeProfile and IncomeProfileReader | MonthlyIncomeProfileController → plain query → JpaIncomeProfileReader, with profile, expected and actual query methods. | Plain snapshot reads depend on outer repeatable-read composition. |
| CompleteAccountSetup and SetupAccountStore | AccountSetupController → use case → store locks owner and supplies scoped settings, income persistence and profile projection. | Store views assume same managed transaction. Constructor supplies Clock and eviction callback. |
| ChangeAccountCurrency and CurrencyAccountStore | StandaloneCurrencyController → use case → store locks owner, checks existing finance data, saves currency and projects profile. | Real narrow substitution. Same ambient write concern as account setup. |
| UpdateIncomeBaseline and IncomeBaselineStore | MonthlyIncomeUpdateController → use case → JpaIncomeBaselineStore locks, writes and returns profile. | Finite validation in plain Java. HTTP owns active transaction. |
| ApplyHistoricalRule and its Session/PreparedApplication | CategorizationRuleController → HistoricalRuleApplication → ApplyHistoricalRule and transaction-scoped Journal. | Useful procedural port around preview token, change snapshots and journaling. Richer rule ownership still tied to legacy persistence. |
| AiCompletionClient, root AI package | MonthlyInsightService → `complete(String,String)` → OpenAiCompatibleAiClient. | Supports synchronous completion substitutes. No model discovery, credential lifecycle, cancellation or stream capabilities. |
| Primary Plaid/FX/Cloudinary/mail/JWT | Controllers and services call concrete implementations. Spring `RestClient`, Cloudinary, mail sender and Google verifier supply technical APIs. | Framework injection makes mocks possible but conveys no core-owned capability contract. |
| Spring Data DAOs and JDBC replay | 10 Spring Data interfaces in `repository`, plus `TransactionSubmissionRepository`. Ledger/identity/bank services call these directly. Their generic JpaRepository methods accept/return ORM rows. | Technical DAOs. Specialized report/read ports legitimately use projections rather than aggregate reconstruction. |

Repository responsibility at the primary baseline is budget identity/period/deltas, rule lookup, historical audit journal, failed webhook storage, recovery token state, pending handoff state, Plaid Item health/cursor/ownership, transaction CRUD/query/transfer candidates, income baseline upsert/read, user/session/locks and submission replay. Each technical repository's exact path and source dependencies appear in the [index](SOURCE_EVIDENCE_INDEX.md). Transaction and Budget repositories expose a wider CRUD surface than is needed by all callers. Core-owned capability/query contracts are smaller and retain explicit mapping.

Factory behavior usually resides in service setter sequences. `SetupSettings.from`, `IncomeBaselineChange.from`, `IncomeMonth` constructor and rule preparation are useful named validation/creation seams. No abstract factory hierarchy is justified. Most project-owned interface substitutes are one implementation plus hand-built or Mockito doubles. Contracts should cover missing owner, transaction scope, rollback and result shapes, which static LSP can only partially assess. Source review found no meaningful production `UnsupportedOperationException` where a provider contract promises support. Extensible capabilities should be optional or segregated instead of emulating an unsupported operation through that exception.

## Runtime and deployment

```mermaid
flowchart TD
    REQ["Tomcat request threads"] --> DB["PostgreSQL and connection pool"]
    REQ --> CACHE["Redis"]
    REQ --> HTTP["Blocking provider calls"]
    SCHED["Spring scheduling"] --> CLAIM["Durable job claims"]
    CLAIM --> DB
    CLAIM --> EXEC["Bounded worker executors"]
    EXEC --> HTTP
    EXEC --> DB
    DB --> POST["Post-commit cache and mail callbacks"]
    POST --> CACHE
```

```mermaid
flowchart TD
    INGRESS["Ingress and HTTPS boundary"] --> APP["Java 21 JVM container"]
    APP --> PG["PostgreSQL service"]
    APP --> R["Redis cache service"]
    APP --> PROVIDERS["HTTPS providers and SMTP"]
    RELEASE["Reviewed Flyway release command"] --> PG
```

The checked-in Fly machine expresses port 8080, HTTPS, one warm machine minimum, region `sin`, one CPU and 1 GB (`fintech-api/fly.toml:6–22`). The repository establishes deployment preferences and a container recipe. It does not establish provider currently running production, network ACLs, database version, public/private topology, instance count, backup/PITR or alerting. Compose provisions PostgreSQL 16 and Redis 7 for local development only, with named volumes. Dockerfile uses Java 21 and Maven 3.9. Source target and architecture CI use Java 17. Resolved runtime libraries include embedded Tomcat 11.0.18, Hibernate 7.2.4.Final, Flyway 11.14.1, PostgreSQL JDBC 42.7.10 and Lettuce 6.8.2.RELEASE. Spring Boot is 4.0.3.

Stateless bearer authentication still reads committed user session version from PostgreSQL per request. Spring task execution has dedicated bounded executors, with one revocation worker, one profile cleanup worker, a bounded recovery-mail queue and configurable sync concurrency defaulting to two. The scheduler handles job polling, metrics logs, sync freshness/reopening and recovery-limiter cleanup. Database queues coordinate between instances through claims, leases and fenced acknowledgements. Local locks/slots are a JVM optimization. Direct in-process email delivery has weaker failure recovery. No Kubernetes, broker, production infra definition, external message subscription or server-side AI stream emerged from the tracked scope.

## Representative sequences

```mermaid
sequenceDiagram
    participant H as Transaction REST
    participant T as Transaction service
    participant D as JPA and JDBC
    participant F as FX adapter
    participant C as Cache
    H->>T: Create with optional submission ID
    T->>D: Lock owner and resolve prior submission
    opt Missing exchange quote
        T->>D: Roll back attempt
        T->>F: Fetch quote outside transaction
        T->>D: Restart and revalidate
    end
    T->>D: Save ledger, budget delta and replay
    D-->>T: Commit
    T->>C: Evict after commit
    T-->>H: Created representation
```

```mermaid
sequenceDiagram
    participant W as Plaid webhook
    participant A as Web adapter
    participant J as PostgreSQL job
    participant X as Sync worker
    participant D as Ledger store
    W->>A: Send signed event
    A->>A: Verify body and signature
    A->>J: Coalesce sync request
    A-->>W: Acknowledge durable admission
    X->>J: Claim generation and lease
    X->>W: Fetch cursor pages outside writes
    X->>D: Lock owner and Item, fence and apply
    D-->>X: Commit ledger and cursor
    X->>J: Complete claim and preserve follow-up
```

```mermaid
sequenceDiagram
    participant R as Rules REST
    participant A as Apply operation
    participant D as Ledger and rule DAOs
    participant C as Cache
    R->>A: Apply preview token
    A->>D: Lock owner and recompute preview
    A->>D: Write classification, budget and journal
    D-->>A: Commit
    A->>C: Invalidate projections
    A-->>R: Return changed count
```

## Primary package tree by contained production types

Package paths are relative to the main Java root. Counts are source files and exclude generated or nested classes.

| Package path | Source files |
| --- | ---: |
| `(application root)` | 1 |
| `accountsetup.adapters.persistence` | 1 |
| `accountsetup.application` | 2 |
| `accountsetup.application.ports` | 1 |
| `accountsetup.domain` | 1 |
| `accountsetup.infrastructure.configuration` | 1 |
| `accountsetup.infrastructure.web` | 1 |
| `ai` | 3 |
| `buddy.infrastructure.web` | 1 |
| `categorization.application` | 1 |
| `categorization.domain` | 2 |
| `categorization.infrastructure` | 1 |
| `config` | 9 |
| `controller` | 10 |
| `currencyupdate.adapters.persistence` | 1 |
| `currencyupdate.application` | 2 |
| `currencyupdate.application.ports` | 1 |
| `currencyupdate.domain` | 1 |
| `currencyupdate.infrastructure.configuration` | 1 |
| `currencyupdate.infrastructure.web` | 1 |
| `dto.auth` | 10 |
| `dto.budget` | 9 |
| `dto.common` | 2 |
| `dto.financialSummary` | 2 |
| `dto.insight` | 2 |
| `dto.plaid` | 10 |
| `dto.recurring` | 1 |
| `dto.rules` | 1 |
| `dto.transaction` | 6 |
| `dto.user` | 11 |
| `exception` | 1 |
| `incomeprofile.adapters.persistence` | 1 |
| `incomeprofile.application` | 2 |
| `incomeprofile.application.ports` | 1 |
| `incomeprofile.domain` | 1 |
| `incomeprofile.infrastructure.configuration` | 1 |
| `incomeprofile.infrastructure.web` | 1 |
| `incomeupdate.adapters.persistence` | 1 |
| `incomeupdate.application` | 2 |
| `incomeupdate.application.ports` | 1 |
| `incomeupdate.domain` | 1 |
| `incomeupdate.infrastructure.configuration` | 1 |
| `incomeupdate.infrastructure.web` | 1 |
| `model` | 14 |
| `recurring.adapters.persistence` | 1 |
| `recurring.application` | 1 |
| `recurring.domain` | 3 |
| `recurring.domain.repositories` | 1 |
| `recurring.infrastructure.cache` | 1 |
| `recurring.infrastructure.configuration` | 1 |
| `recurring.infrastructure.web` | 1 |
| `reporting.adapters.persistence` | 1 |
| `reporting.application` | 1 |
| `reporting.application.ports` | 1 |
| `reporting.domain` | 3 |
| `reporting.infrastructure` | 1 |
| `reporting.infrastructure.configuration` | 1 |
| `reporting.infrastructure.web` | 1 |
| `repository` | 11 |
| `security` | 5 |
| `service` | 46 |
| `shared.domain` | 1 |
