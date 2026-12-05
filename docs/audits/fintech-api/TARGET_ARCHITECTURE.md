# Proposed Fundleaf backend architecture

**Status** Pending approval. This is a design for incremental adoption. The [implemented architecture](CURRENT_ARCHITECTURE.md) documents what currently exists. The [roadmap](REMEDIATION_ROADMAP.md) specifies the migration order and gates.

## Architectural drivers

1. Financial facts and projections must remain accurate through manual edits, replays, refunds, transfer pairing, category changes and provider updates.
2. Access control and consent must survive concurrency, account changes, process replacement and independent external failure.
3. The application must keep serving installed mobile clients through a gradual migration.
4. A maintainer should be able to change provider integration, financial policy or storage without editing unrelated use cases.
5. Operational complexity must fit the current single backend, shared PostgreSQL and optional Redis topology.

## Context map

```mermaid
flowchart TD
    P["Identity and Profile"] -->|"owner and currency"| F["Ledger and Budgeting"]
    B["Bank Connections"] -->|"normalized changes"| F
    F -->|"authorized facts"| I["Financial Insights"]
    P -->|"account and consent"| A["AI Experiences"]
    I -->|"minimum deterministic facts"| A
    B -->|"provider adapters"| E["External services"]
```

| Context | Owned capabilities and language | Owned data and aggregate roots | Public contracts and consistency |
| --- | --- | --- | --- |
| Ledger and Budgeting | Core. Ledger entry, expense, income, expense credit, transfer, repayment, classification rule, monthly budget and planned contribution. | LedgerEntry, MonthlyBudget and ClassificationRule roots. Pending identity and applied classification metadata have explicit ownership. Budget spending is a projection. Categorization journal is a durable command audit record. | `LedgerCommands`, `LedgerQueries`, `ImportLedgerChanges`, and `BudgetCommands`. Keep owner budget effects and entry writes atomic. |
| Bank Connections | Supporting. Bank connection, financial account reference, provider credential, observation, checkpoint, repair and consent revocation. | BankConnection root, qualified account reference, credential envelope and checkpoint. Durable status/job/attempt/revocation records have separate delivery lifecycles. | `BankConnections`, `AdmitBankEvent`, `BankSyncWorker`, and `RemoveOwnerBankConnections`. Local cleanup intent and removal are atomic. Remote cleanup is eventually consistent. |
| Identity and Profile | Generic identity and supporting profile/setup. Actor, external identity, session generation, account display currency, income baseline and account lifecycle. | UserIdentity and Profile roots or projections under independent access rules. ExternalIdentity binding is unique by issuer/subject. Recovery challenge is scoped to identity and session update policy. | `Authenticate`, `LinkExternalIdentity`, `ProfileCommands`, and `OwnerDirectory`. Hold current owner-wide transaction where identity deletion or currency changes must be atomic across contexts. |
| Financial Insights | Core reporting and supporting recurring inference. Report snapshot, calendar month, budget usage, recurring pattern and cash-flow basis. | Query model rather than a large aggregate. Snapshot uses ledger/budget/expected-income facts and separate versioned cache. | `ReadMonthlyReport`, `ReadMonthlyIncomeProfile`, `ReadRecurringPayments`. Repeatable-read report path and explicit eventual cache staleness policy. |
| AI Experiences | Supporting. Feature availability, disclosure version, consent receipt, submitted context and generated narrative. | Separate legacy AI consent and client Buddy scopes. If expanded server-side, provider connection and consent admission record have distinct lifecycle from the financial report. | `ReadBuddyAvailability`, `UpdateProcessingConsent`, `GenerateMonthlyExplanation`. Send only admitted minimal facts. Provider account/model state belongs to the path that actually processes it. |

Ledger and Budgeting stay in a single bounded context because its owners share and enforce one financial language and atomic projection semantics. Internal Ledger and Budget modules can still have separate public operations. Bank Connections uses an anti-corruption layer for each vendor, with a Customer–Supplier relationship to Ledger import. Reporting reads Ledger/Budget facts through a read port. Identity provides stable actor/currency via a narrow API. Keep `shared.domain` to explicitly shared value objects with consistent meaning. Preserve separate native Buddy and legacy AI processing unless product scope explicitly changes.

## Aggregate boundaries and glossary

```mermaid
flowchart TD
    ENTRY["LedgerEntry root"]
    ENTRY --> MONEY["Money and source valuation"]
    ENTRY --> C["Classification and provenance"]
    ENTRY --> X["Provider transaction reference"]
    ENTRY --> BA["Optional BudgetId"]
    BUDGET["MonthlyBudget root"] --> P["Owner, category and period"]
    BUDGET --> L["Limit and projection version"]
    BANK["BankConnection root"] --> CRED["Credential reference and checkpoint"]
    ID["UserIdentity root"] --> SUB["Issuer/subject and session version"]
```

| Term and owner | Proposed meaning and invariant |
| --- | --- |
| Ledger entry | Canonical Fundleaf transaction, identified independently of a vendor. Link provider references through integration metadata. Keep a source fact and an explicit permitted override separate. |
| Money | Finite decimal magnitude with specified scale/currency. Require currency equality for arithmetic. Keep local sign/direction in an explicit classification rather than infer it in unrelated code. Convert using a quote with rate, provider and as-of time. |
| Expense, income, expense credit | Spending, actual inflow, and a reversal of eligible spending. An expense credit is never counted as income. Preserve signed compatibility representations at the API boundary. |
| Transfer and card repayment | Movement of owned funds and debt settlement respectively. Both stay visible, excluded from cash-flow spending, income and budget usage. Preserve evidence supporting classification. |
| Owner identity and financial account | Owner refers to Fundleaf UserId. A financial account is a banking source within or related to a bank connection, never an authentication account. Cross-context references use stable IDs. |
| Bank connection | A provider-specific relationship with a lifecycle, scoped to one owner. Credential and checkpoint are separately protected. Financial account IDs and transaction IDs must be provider-qualified. |
| Planned income vs actual income | Planned income is a user-configured month-effective baseline. Actual income is eligible ledger inflow. A report's displayed basis explains any fallback. |
| Monthly budget | Owner/category/period limit with a declared currency. Spent derives from attached eligible entries. Remaining is available limit minus spent. An auto-created bucket can be unbudgeted. |
| Posted date, authorization instant and reporting month | Distinct concepts. Define UTC and date-only handling explicitly. Keep installed-client month representation; choose localization or posting-period semantics through a dedicated conversion policy when desired. |
| Recurring pattern or upcoming bill | Inferred probability/next-date estimate from eligible observed expenses. Persist a separate bill lifecycle only if users begin managing reminders, approvals or due dates server-side. |
| Financial summary vs generated narrative | Summary contains deterministic, authorized facts. A narrative is model output. Its claims cannot update balances, trigger transfers or become authoritative financial totals. |

Use a small set of meaningful values such as `Money`, `Period`, `UserId`, `BudgetId`, and `ProviderReference` where they prevent category errors. `Money.of` and `LedgerEntry.imported` can enforce classification, provenance, currency and amount invariants at construction. Keep persistence IDs and implementation details out of domain aggregate constructors. Do not model all user records as internal entities of a single aggregate.

## Layering and ownership

| Package pattern | Responsibilities and allowed dependencies | Public surface and prohibition |
| --- | --- | --- |
| `<context>.domain` | Typed values, pure aggregate behavior, invariant checks, domain policy and approved shared kernel. | Kernel contracts only where intentional. No persistence, transport, Spring or provider types. |
| `<context>.application.api` | Use-case command/query contracts and plain actor/ID/results. | Only published context API; version changes deliberately. No DTOs tied to HTTP, DB or provider schemas. |
| `<context>.application` | Commands and orchestration against own domain and ports, plus other contexts' declared API. | Package internals hidden from peer modules. No concrete provider or framework classes. |
| `<context>.application.ports` | Aggregate repository and query capabilities, clock, transactions or delivery only when genuinely required by workflow. | Scoped contracts describe transaction/precondition semantics. Avoid generic forwarding layers. |
| `<context>.adapters.persistence` | Owned DAO, SQL/JPA mapping, implementation of repository/query/store contracts. | Keep technical entities and persistence queries local. Narrow read views may legitimately join allowed source data. |
| `<context>.adapters.provider` | Vendor-specific credential, payload, taxonomy, health and error mapping. | No vendor SDK or raw JSON exits, except scoped opaque metadata retained by a provider-owned store. |
| `<context>.infrastructure.web/jobs/configuration` | HTTP mapping, request authorization, job polling, composition, outer transaction/cache decorators and technical observability. | Adapters call public operation contracts. Controllers do not call DAOs. Configuration selects concrete providers. |

Map where representations vary: external money evidence → internal financial fact, HTTP DTO → command, domain entry → persistence row. Keep small read-only records as projections. While refactoring legacy writers, it is reasonable to reuse DAO entities inside adapters and retain Spring transaction decorators outside clean core. Split rich domain representations only when they enforce real invariants. The single Maven module can adopt compile-time package rules and public API boundaries before stronger physical separation.

## Proposed realization and transaction boundaries

| Operation | Level 1 application/contexts | Level 2 facade or owned internals | Level 3 aggregate invariants and transaction |
| --- | --- | --- | --- |
| Record or edit expense | Parse authenticated actor, invoke LedgerCommands, fetch FX quote through an owned capability when needed. | Ledger obtains owner/budget/calendar context, loads identified entry, saves state and adjusts projection. | LedgerEntry evaluates allowed override, sign and owner links. One owner-scoped write includes replay record and budget delta. |
| Apply categorization history | Command dispatch to rules facade plus Ledger commands. | Validate revision/snapshot under storage scope, compute winning change set, persist journal and apply ledger/budget updates. | Rule/entry own matching/override decisions. Apply and undo preserve all-or-nothing across a bounded batch. |
| Apply provider sequence | Bank worker requests normalized change pages, then invokes atomic Store commit/ledger port. | Acquire owner then connection lock, verify identity/lease/checkpoint, apply normalized facts and publish durable intent as needed. | Entry consumes evidence, removes superseded pending references and adjusts projection. Checkpoint and ledger effects share one transaction. |
| Repair connection | Webhook or client adapter invokes same bank repair operation. | Compare event state, advance health and queue generation in a single bank transaction. | BankConnection controls repair/expiration transitions; retry coalesces by operation/state. |
| Delete account | Identity command coordinates Ledger, Bank and Profile through explicit APIs. | Lock owner, finalize deletion and record durable remote cleanup intents. | Deactivate session and remove data atomically where required; remote cleanup proceeds independently after commit. |
| Generate a narrative | AI command checks a dedicated consent admission contract and reads deterministic minimized facts. | Admission version and state are enforced before submission; adapter sends under bounded resource policy and response is checked before returning. | Consent receipt and app session remain separate from generated text. External I/O must not hold the general financial owner write lock once the new protocol has been specified and verified. |

```mermaid
sequenceDiagram
    participant H as Webhook or repair REST
    participant A as Repair connection
    participant P as Bank persistence port
    participant J as Job runner
    H->>A: Request authorized repair
    A->>P: Transition and enqueue atomically
    P-->>A: Durable health and generation
    A-->>H: Return accepted state
    J->>P: Claim generation when due
```

```mermaid
sequenceDiagram
    participant A as Insight operation
    participant C as Consent admission
    participant F as Financial report
    participant G as AI adapter
    A->>F: Read minimized snapshot
    A->>C: Admit for owner and version
    alt Consent and quota accepted
        A->>G: Dispatch bounded context
        G-->>A: Return generated text
        A->>C: Check delivery eligibility
    else Revoked or denied
        C-->>A: Reject outbound processing
    end
```

Proposed runtime retains PostgreSQL jobs, short I/O-free write boundaries, owner/cursor fencing, independent bounded pools and Redis as a disposable read optimization. A provider webhook plus durable admission is a point-to-point delivery path, with at-least-once delivery and idempotent processing. In-process direct calls serve high-cohesion operations. Add an outbox when durable delivery is needed across an existing write boundary; current revocation and profile cleanup already demonstrate why. Introducing a broker would require measured pressure or independent consumers. Use an identity transaction façade for reauthorization, deletion and sensitive writes rather than exposing DAO locks to the transport layer.

## Quality scenarios and ADD

All numeric goals below are proposals, to be calibrated against a measured baseline.

| Stimulus and environment | Affected element and response | Target measure / design tactic |
| --- | --- | --- |
| Maintainer adds another bank provider in development | Bank composition and adapters route by reference, normalize external facts, retain ledger/API behavior. | Zero changes to ledger policy tests and budget math; equal-ID isolation tests pass. Capability ports plus ACL, B-01/B-02. |
| Provider pages mutate, duplicate or stop midway during import | Cursor/ledger sequence remains atomic and can restart. | No new rows or cursor movement on staged abort; repeat import changes no totals. Recovery tests run on real PostgreSQL, B-03/B-05. |
| User revokes sharing while a provider is slow | Consent gate denies later admissions, a completed revocation bounds further delivery and unrelated financial writes continue. | Zero dispatches after revocation wins in barrier tests. Set an admission control budget after measuring provider latency. AI-02. |
| Verified third-party token represents a different subject than the enrolled account | Identity denies unlinked access and avoids comparing email as identity credential. | Zero implicit cross-subject account bindings in migration and login matrix. S-01. |
| Redis goes away while a transaction posts | DB commits, uncached report stays available and stale cache fills do not dominate the new version. | Exact owner-scope and snapshot outcomes in race and outage tests. Measure read latency and any revision query overhead. C-01. |
| A deployment replaces a worker during an import/revocation | Lease expires and another instance resumes or safely retries. | No double contribution and visible queue age. Recovery under 2× configured lease duration in a representative fixture, subject to backoff. O-01/O-03. |
| A maintainer changes amount precision or currency conventions | Internal Money uses consistent arithmetic. Old API serialization and migration preserve approved amounts. | Zero unclassified aggregate deltas on eligible fixture and shadow reconciliation. F-01–F-06. |

Design iteration 1 refines Identity, ledger money and bank repair by prioritizing safety, typed contracts and local atomicity. Design iteration 2 refines module APIs and ownership under the modifiability and testability drivers, with incremental extraction and dependency fitness tests. Design iteration 3 refines runtime connectors under recovery and capacity drivers, evaluating in-process bounded pools, PostgreSQL jobs and separate worker processes. Proving each architecture choice requires the scenario's response measure, not just a passing design review.

## Alternatives and pending ADRs

| ADR and drivers | Alternatives and recommended decision | Trade-off, risks, cost and verification |
| --- | --- | --- |
| ADR-01 Context granularity. Correctness, maintainability and operational simplicity. | Keep layered monolith as-is, use a modular monolith with internal clean boundaries, or distribute into services. Adopt modular monolith using existing pilots and tests. | Lower operational cost and easier atomicity. Requires sequencing imports and owner operations. Reversible module extraction. Verify no dependency cycle and write invariants unchanged. |
| ADR-02 Money and budget projection. Accuracy vs performance. | Retain doubles and deltas, derive every read from decimal ledger, or maintain reconciled decimal projections. Adopt decimal ledger truth and pick projections from measured workload. | One-time schema/migration cost, substantial financial and serialization risk. Shadow comparisons and rollback compatibility required. |
| ADR-03 Persistence boundaries. Framework isolation vs mapping cost. | Global universal entities, mapping each model, selective domain separation. Use technology-independent financial policy and lean ORM adapters. Retain direct read projections. | Additional mapping only where behavior differs. Enforce domain round-trip and owner-scoped query contracts. |
| ADR-04 Bank delivery and optional providers. Recovery and substitution. | Synchronous controller sync, current PostgreSQL work queue, queue broker or separate worker. Keep PostgreSQL queue and adapt capability routing when a second provider exists. | Preserves checked-in operations and transfer atomicity. Potential pool contention, recoverability depends on DB. Verify idempotency, owner/cursor fencing and staged checkout failure controls. |
| ADR-05 Consent admission and AI separation. Privacy and lock pressure. | Current lock-through-call, client-only consent, or explicit versioned backend admission plus bounded I/O when server processing applies. Retain two scopes and prototype the third option only for server legacy or a product-approved broker. | More coordination and no retraction of sent data. Keep legacy current policy until the transition contract is proven. Affected specs include Fundleaf owner, AI account/session version and request lifecycle. |
| ADR-06 Identity linking. Account safety and continuity. | Email-based implicit linking, verified-email-only linking, or reauthenticated explicit enrollment with subject binding. Choose explicit linking with recoverable enrollment migration. | Existing users may require re-enrollment and careful support. Verify subject ownership, session revocation, provider mismatch and changes to email claims. |
| ADR-07 Cache and API compatibility. Correctness and deployed-client continuity. | Current cache-aside, versioned derived caches, or uncached authoritative reads. Add typed cache values and choose generation policy after load testing. Retain transport routes/fields during rollout. | New namespace causes temporary misses, compatibility aids rollback. Measure DB impact and verify no stale refill. |

Decisions are deliberately pending. The immediate recommendations favor correction of evidenced defects and defining contracts. New infrastructure, linked account data, or a generic provider framework require distinct drivers.
