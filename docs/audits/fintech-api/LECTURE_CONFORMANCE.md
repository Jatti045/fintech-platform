# SEG 3102 conformance matrix

The lecture criteria here are those enumerated by [the audit specification](../../ARCHITECTURE_AUDIT_SPEC.md). No independent lecture slides, recordings or grading rubric were supplied for this run. Java paths are relative to the main package root. Finding IDs link through the [findings register](FINDINGS_REGISTER.md).

| Lecture concept | Applicable? | Current status | Evidence | Finding IDs | Proposed improvement |
| --- | --- | --- | --- | --- | --- |
| SRP and reasons to change | Yes | Non-compliant | TransactionService.java:97–182,191–371,423–649 | A-01 | Extract operation and adapters along actual changes. |
| Open/Closed and variation | Yes | Partially compliant | AiCompletionClient.java:10–15 and PlaidService.java:151–358; banking port improvements on tracking | B-01, B-02, AI-01 | Add provider capabilities only when variation exists. |
| LSP and behavioral contracts | Yes | Partially compliant | TransactionService.java:60–66,639; ConnectionStore contracts on tracking | A-02, B-02 | Contract tests including absent capability and transaction guarantees. |
| ISP | Yes | Partially compliant | ExpenseHistory.java:7–8, BudgetRepository.java:16–59, tracking ConnectionStore.java:11–50 | A-03, B-02 | Keep query ports narrow and separate distinct banking capability contracts. |
| DIP and composition | Yes | Partially compliant | GetRecurringPayments.java:3–20, JpaExpenseHistory.java:3–19 vs TransactionService.java:3–74 | A-01, A-02 | Wire inner-owned repositories and generators at composition. |
| Separation, cohesion, coupling, visibility and functional independence | Yes | Partially compliant | Reporting/recurring packages versus service/model/DAO bytecode edges | A-01, A-03, A-05 | Enforce context APIs; preserve narrow genuine seams. |
| Encapsulation and Information Expert | Yes | Partially compliant | Transaction.java:31–60,143–180 and TransactionClassificationService.java:94–125 | A-01, F-06 | Enforce entry-local invariants in LedgerEntry. |
| DRY, KISS, YAGNI, composition over inheritance | Yes | Partially compliant | Shared currency policy is narrow; duplicated period selection and unused DAO arithmetic | A-06, API-01 | Remove dead paths and compose small policies. Keep one deployment. |
| Problem space and subdomains | Yes | Partially compliant | README, ledger/reporting implementation and current context map | A-03 | Model operations as ledger, budgeting and bank connections rather than assigning a context to a vendor name. |
| Context boundaries and ubiquitous language | Yes | Partially compliant | Transaction.java:55–70,72–138, User.java:59–92 and wire DTOs | A-03, F-06 | Establish glossary and separate posted/value/owner concepts. |
| Entity identity, lifecycle and validity | Yes | Partially compliant | JPA UUID and setters; rule revision and bank state | A-03, F-04 | Expose aggregates with stable IDs and explicit behavior. |
| Value objects and safe arithmetic | Yes | Partially compliant | IncomeMonth.java:7–25, SetupSettings / IncomeBaselineChange, double ledger schema | D-01, F-01 | Validate monetary state and period at construction. |
| Aggregates and root ownership | Yes | Partially compliant | User.java:82–92, Transaction.java:143–149, owner lock | A-03, F-02, F-04, F-07 | Model small roots and owner-scoped transaction invariant. |
| One transaction per aggregate | Yes | Justified exception | TransactionService.java:249–371 and PlaidService.java:281–358 | F-02, B-05 | Keep financial atomic changes together while ownership becomes explicit. |
| Domain services | Yes | Partially compliant | Reporting calculator, recurring detector and classification policy vs mixed legacy service | A-01 | Keep pure calculations separate from application I/O. |
| Domain events and Observer | Yes, as a design option | Justified exception | Direct calls and transaction synchronization at FinancialCacheInvalidator.java:60–74 | C-01 | Preserve synchronous invariants. Add durable facts only for demonstrated needs. |
| Repository and Data Mapper | Yes | Partially compliant | BudgetRepository.java:16–59, JpaExpenseHistory.java:10–32 | A-03, F-02 | Aggregate store and specialized read projection ports. |
| Factory and valid construction | Yes | Partially compliant | SetupSettings.java:7–17, TransactionService.java:323–340 | D-01, F-01 | Named construction and invariant checks where important. |
| Facade and module public API | Yes | Partially compliant | FinancialReportService.java and legacy cross-DAO calls | A-03, A-05 | Largely operation-scoped contracts with owners. |
| Adapter and anti-corruption | Yes | Partially compliant | PlaidService.java:589–690, tracking PlaidBankGateway.java:149–227 | B-01, B-02, F-03 | Translate mandatory data and provider semantics at boundary. |
| Use case realization levels 1/2/3 | Yes | Partially compliant | AccountSetupController.java:27–59, CompleteAccountSetup.java:24–39 vs TransactionService.java:196–371 | A-01, A-04 | Move orchestration and identity/ledger business checks behind explicit operations. |
| Application commands, queries, contracts and DTOs | Yes | Partially compliant | TransactionDataResponse and Business Contracts inventory | API-01, API-02, F-06 | Pin inputs, preconditions, changes and failures independent of HTTP presentation. |
| Four Clean Architecture rings and source dependency direction | Yes | Partially compliant | Pure migrated packages, legacy source/bytecode imports index | A-01–A-05 | App-owned ports and outer wiring with bounded exceptions. |
| Hexagonal driving and driven adapters | Yes | Partially compliant | Recurring/financial/report ports versus legacy concrete calls | A-03, B-01, B-02 | Preserve genuine inbound/outbound distinctions and narrow interfaces. |
| Framework independence | Yes | Partially compliant | Plain policy and operation test suites pass; adapters depend on Spring and ORM | A-02, A-04 | Composition-root decoration to keep core reusable. |
| Strict versus relaxed layering | Yes | Justified exception | Legacy baseline ledger and migratory read adapters | A-03, A-05 | Avoid blind full mapping; phase out named exceptions. |
| Context mapping, Partnership and Shared Kernel | Yes | Partially compliant | User/ledger/budget shared schema, shared/domain/CurrencyChange.java:6–14 | A-03 | Narrow shared model to reliable values and formal shared transaction contracts. |
| Customer–Supplier, Conformist, ACL, Open Host Service and Separate Ways | Yes | Partially compliant | Reporting reads, Plaid HTTP, Google verifier and separate native Buddy/server AI edges | B-01, B-02, AI-01, S-01 | Explicit contract ownership and qualified adapter models. |
| REST resource interface and Richardson model | Yes | Partially compliant | Source route index, BudgetController.java:25,59,72–93, InsightController.java:34–49 | API-01 | Document code-first contract and deprecate legacy command GET. |
| HATEOAS | Optional | Justified exception | First-party native API uses fixed authenticated resource paths; no demonstrated navigation requirement | API-01 | Retain stable contract and improve documentation first. |
| API-first versus code-first, OpenAPI | Yes | Partially compliant | Java MVC/DTO contract, no checked-in OpenAPI surface identified | API-01 | Publish compatibility schemas and validation errors. |
| GraphQL and BFF evaluation | As an alternative | Justified exception | Existing scoped finance/report/availability resources, no measured fetch issue | — | Keep REST unless a measurable client constraint emerges. |
| Persistence separation, transaction boundary and relational integrity | Yes | Partially compliant | ORM and DAO coupling, V1, V19, PlaidService.java:281–358 | F-02, F-04, F-07, B-03 | Preserve atomic operation contract, improve bounded ownership. |
| Roles/RBAC | Conditional | Not applicable to present owner-only business model | SecurityConfig.java:91–110 and UserService.java:212–219; disabled role fixture | S-05 | Keep authenticating owners and document explicit roles only for approved admin use cases. |
| Concurrency view and connector design | Yes | Partially compliant | AsyncConfig.java:13–61, PlaidSyncJobService.java:102–167 and runtime diagram | B-03, B-05, B-07, O-03 | Keep short write boundaries and instrument pool saturation and recovery. |
| RPC, request/response and synchronous orchestration | Yes | Partially compliant | Blocking RestClients and MonthlyInsightService.java:83–105 | AI-02, B-06 | Bound I/O and move outside general DB transactions where consent permits. |
| Point-to-point/work queues, retries and store-and-forward | Yes | Partially compliant | V22/V28/V31 durable DB queue versus after-commit mail | B-03, B-04, O-02 | Atomic intent and idempotent delivery for relevant operations. |
| Publish/subscribe, broker, AMQP and choreography | Architectural alternative | Justified exception | No broker or internal subscription topology; current single orchestration chain | O-03 | Maintain explicit orchestration, reassess when an independent consumer is justified. |
| Deployment view and cloud architecture | Yes | Partially compliant | Dockerfile, fly.toml, Compose and release strategy | O-01, O-03, S-02 | Verify container, managed services, migration order and rollback. |
| Kubernetes constructs | Conditional | Not applicable | No manifests; one app topology | O-01 | Avoid orchestrator without a demonstrated driver. |
| Design postulation, diversification, convergence, representation and elaboration | Yes | Partially compliant | Historical architecture docs and available production checks | A-05, O-01 | Record alternatives, views and conditionally chosen tactics in ADRs. |
| ADD and quality attributes | Yes | Partially compliant | Worker decisions, cache degradation and proposed response measures | B-05, C-01, O-03 | Measure current behavior and validate design iterations. |
| SAAM/ATAM-style scenarios and change impact | Yes | Partially compliant | Saved branching/refactor change evidence and change-impact matrix | B-02, A-03 | Use quality scenarios to reject speculative abstraction. |
| Architecture fitness and evolution | Yes | Compliant for declared migration policy | ArchitectureTest and ArchitecturePolicy along with exact legacy ledger, architecture CI | A-05, O-01 | Incrementally tighten rule coverage and add integration fit checks. |
| Unit and behavior-driven testing | Yes | Partially compliant | Operation, golden, security and accounting scenarios in source index | A-02, O-01 | Codify precondition, failure, concurrent and boundary outcomes. |
| Stubbed use cases and contract verification | Yes | Partially compliant | Plain reporting/recurring/profile tests, bank refactor port doubles | A-02, B-02 | Shared behavioral provider and storage contracts where substitutes exist. |
| Integration tests and property verification | Yes | Partially compliant | PostgreSQL/Redis suites present; runtime blocked here; no formal simulation proof | F-01, F-02, B-03, O-01 | CI with realistic infrastructure, property-based reference model. |
| AI and deterministic specifications | Yes | Partially compliant | Deterministic FinancialReportCalculator and probabilistic MonthlyInsightService response validation | AI-01, AI-02 | Verify domain facts/authorization independently, constrain generated narrative. |

## Supplementary production engineering

| Topic | Applicable? | Status | Evidence and improvement |
| --- | --- | --- | --- |
| Strategy and Specification | Yes | Partially compliant | JPA transaction filters are persistence specifications; classification and budget suggestions have single policy procedures. Use reusable composition only for real alternate policies. |
| Command, Builder, Decorator, Proxy | Yes | Partially compliant | DTOs encode actions, cache/transactions are proxy/decorator mechanisms, RestClient builders construct infrastructure. A command bus or application builder hierarchy is unnecessary. |
| Template Method, State and Chain of Responsibility | As alternatives | Justified exception | Persisted bank/job status and simple classification precedence are more direct than inheritance or chain scaffolding. Consider typed state transitions for B-03. |
| Credential rotation, data retention and operator signals | Yes | Partially compliant | AES-GCM, stored session version and scoped caches are implemented. No evidence for production rotation/PITR. S-04/O-03. |
| Precision, UTC semantics and migration reconciliation | Yes | Partially compliant | F-01–F-07. Verify rounding, inclusion/exclusion and period boundaries in a replay. |
| Infrastructure saturation, size and retention | Yes | Unverified at runtime | Blocking dependencies and bounded executor capacities were inspected. No load measurement, container runtime or live provider request was performed. |
