# Verification, migrations and operations

## Executed results

| Check | Primary `cca5d24` | Tracking `a40139c` |
| --- | --- | --- |
| Java 17 offline compile and package from a clean archive | Passed | Passed |
| Selected unit, plain-policy, web-slice and architecture tests | 454 passed in 45 suites. Zero failures/errors/skips. | 460 passed in 49 suites. Zero failures/errors/skips. |
| Architecture subsets included in the totals | 26 passed (22 policy counterexamples, four production checks) | 27 passed (23 policy counterexamples, four production checks) |
| Dependency tree | Maven offline resolution passed | Package resolved with the same POM |
| Production bytecode dependency extraction | 632 internal class pairs | 762 internal class pairs |
| Direct Java check of income value construction and floating point delta | Negative direct constructor value accepted. `0.1 + 0.2 - 0.3` yielded `5.551115123125783E-17`. | Same code is unchanged by the tracking ref. |
| Compose model parse in archive | `docker compose -f docker-compose.yml config --quiet` succeeded without starting services. | Configuration unchanged. |

### Commands and limitations

- Baseline from `git status --short --branch`, `git rev-parse HEAD origin/main`, `git ls-files`, and `git diff HEAD..origin/main`. Each ref was archived without ignored configuration into a temporary directory. The pre-existing worktree deletions and client modification were preserved.
- Executed an offline Maven `clean package` with an explicit `-Dtest` list compiled from files named `*Test.java`, excluding integration-package and `*IntegrationTest` paths and the application context test. Used JDK 17 and an explicit Byte Buddy `-javaagent` from the existing Maven cache because Mockito self-attach is unavailable in this sandbox. Environment inheritance was minimized. No Maven configuration or dependencies changed.
- An earlier test attempt selected one PostgreSQL characterization case and was also blocked by self-attachment. It reported 437 engine executions, zero assertion failures and 265 setup errors. The corrected run counts above supersede it for the selected offline suite. Neither run establishes results for the PostgreSQL characterization.
- Checked the XML counters in each archive's Surefire reports. The source index lists test files that were included and those that were source-reviewed but outside execution. Used offline `mvn dependency:tree` to verify resolved dependency versions. `jdeps` treats nested classes as their owning class in counts.
- Attempted to provision a fresh PostgreSQL 18 server in a temporary directory. `initdb` failed on `shmget: Operation not permitted`. Docker CLI showed an inaccessible daemon socket. Java's isolated JShell execution separately returned a socket bind permission error. A direct Java source launch with no socket requirement verified the value-object observation. No existing database, cache or deployment was touched.
- The PostgreSQL/Redis/actual provider workloads, image runtime, full MVC live startup, migration execution, socket-level cache race, multi-instance timing and load/latency behavior remain unverified. No security exploit, production traffic or credential test was executed.

## Persistence and migration review

`fintech-api/src/main/resources/db/migration/` contains the active history and `db/historical/V15__detach_income_from_budgets.sql` is outside the Flyway location. Version gaps such as V13 do not themselves cause an error. The former V15 collision is dealt with by the approved legacy-history instructions and V15.1. Executable migration statement anchors are in the [source index](SOURCE_EVIDENCE_INDEX.md). `config/DatabaseMigrations.java:13–39` rejects pending, future and invalid schema history during ordinary start. Hibernate validates mappings and open-session-in-view is disabled by application configuration. These are positive operational controls.

| Version set | Observed migration contract and engineering review |
| --- | --- |
| V1–V8 | Initial users, budgets, transactions, recovery and removed goals; profile image ID, original currency, monthly income extraction and provider auth. Foreign keys are independent for owner versus budget. Scalar money columns are doubles. |
| V9–V16.1 | Plaid Items and global unique provider transaction ID, nullable budget link, auto-created budgets, transfer boolean and imported metadata, selected V15.1 data correction and historical guards. Item health, plaintext dead-letter payload fields and diagnostics are introduced. Owner-scope and retention remain application concerns. |
| V17–V19 | Delete goals and rebuild unique owner/category/period invariant. Duplicates are deterministically rerouted to keepers; V19 adds case/trim-insensitive protection. Merging prior spent values is intentionally historical logic and needs a source-of-truth comparison during a legacy upgrade. |
| V20–V24 | Pending/provider lifecycle, explicit refund repair with signed expense attribution, durable queue and generation constraints, default-off AI consent, rule metadata and undo journal/handoff. Backfills only use retained evidence. |
| V25–V28 | Recovery attempt/rate buckets, user session and update version, durable revocation independent of local Item. DB representation supports multi-instance owner/worker claims. |
| V29–V35 | Replay snapshots keyed by owner and submission, exchange-attempt state and recovery, image cleanup, schema alignment, deterministic preview index, initial setup marker, explicit repayment classification and budget repair. V35 depends on execution inside a PostgreSQL transaction because its temp table is ON COMMIT DROP. No production history or checksum queried. |

`fintech-api/seeds/clear_budgets_transactions.sql` and `seed_budgets_transactions.sql` are manual fixtures with write behavior. They were reviewed as local developer artifacts and were not executed. Production cardinalities, migration rewrite duration, old-row proprietary category distributions and operator rollback objectives determine whether a given future change needs an expand/contract window. Current Flyway future-version checks require an intentional compatible rollout and prevent starting old binaries against a newer recorded schema without a plan.

## Test quality and SEG 3102 verification

| Area | Existing useful evidence | Important gap and proposed regression |
| --- | --- | --- |
| Plain unit and contract tests | RecurringPaymentReadTest and FinancialReportPolicyTest isolate pure policy and clocks/ports. SetupPolicyTest, CurrencyPolicyTest, IncomeBaselinePolicyTest and ApplyHistoricalRuleTest exercise explicit policy inputs. Tracking adds ManageBankConnectionsTest, BankSyncSequenceTest and composition checks. | Establish shared adapter contracts with richer fake failures and round trips, including a second provider only when selected. Field-injection tests may bypass production mechanisms. |
| Tests with real infrastructure | BaseIntegrationTest uses Spring Boot/MockMvc, real PostgreSQL configuration, actual Flyway, schema validation and transaction controls. FinancialCacheIntegrationTest checks healthy Redis, rollback/cache invalidation and outage behavior. FinancialCacheRedisUnavailableIntegrationTest checks bypass. | Real suite is absent from checked-in CI. Retain PostgreSQL instead of replacing it with H2. Package disposable environments with explicit Redis-required flag in CI. |
| Ledger money and categorization | PlaidCreditCardPaymentIntegrationTest, PlaidRefundAccountingIntegrationTest, InternalTransferAccountingIntegrationTest and BudgetSpentConcurrencyIntegrationTest have real scenarios. Preview golden tests pin ordering and response/journal bytes. | Add property-based generation for signed classification/delta combinations, reconciliation, edit-plus-import, monotonic checkpoints and projection parity through removals. |
| Security and privacy | SessionRevocationIntegrationTest, PasswordRecoverySecurityIntegrationTest, AiPrivacyIntegrationTest and PlaidWebhookSecurityTest exercise access, revocation, failure counters, signature gating and in-flight consent. AiLoggingSafetyTest checks sanitized provider handling. | Subject linking, health redaction, webhook health+job atomicity, typed cache serialization, absence of secrets in generic exception logs and staged provider credential migration. |
| Worker reliability | Distributed locking, fencing, queue generation/backoff, revocation and transaction boundary fixtures. PlaidSyncFencingIntegrationTest covers original-cursor restart, intermediate failure and a sequence beyond 50 pages. | Add crash-window tests for attempt completion, DB outage between health transition and queue admission, queue/Item clock skew and resource-pressure failover. No claim of measured resilience. |
| Source architecture | ArchUnit import scans every production class and checks controlled strict features plus a legacy ledger. Counterexamples exercise framework leaks, controller→DAO, DI violations and module cycles. | Protect declared cross-context public API and vendor-only dependencies after migrations. Add runtime bean-wiring, SQL ownership, outbox and consent properties that bytecode rules cannot establish. |
| Contract and BDD format | Descriptive method names and scenario-level integration fixtures provide behavior coverage without a Gherkin runner. | Add Given/When/Then acceptance scenarios tied to explicit commands and invariants for high-risk flows. Keep a lightweight approach unless a non-developer audience needs executable Gherkin. |

Proposed property tests should assert invariance to order where the operation is commutative, idempotence for identical durable identities, conservation of changes for refunds/splits/removals, and projection agreement after rollback. Provider update order may matter; encode a generated valid sequence with explicit precedence rather than asserting arbitrary commutativity. An executable reference model and comparison to real PostgreSQL after each generated action would provide stronger evidence than several ad hoc examples. This audit establishes no formal correctness proof.

## Deployment and operational behavior

- The checked-in deployment uses a two-stage image. It does not declare a non-root runtime account, digest pin, container health probe or explicitly configured stop timeout. The same image starts a web process and the worker schedulers. Local Compose provides database/cache volumes but is not the production network topology.
- Readiness currently uses `HealthController` and returns an ordinary success status when the DB probe throws. Job queue age, processing times and stale counts are log-based. Redis failures are best effort and can leave stale data until TTL.
- No Spring application profiles beyond ordinary default plus test properties were needed for the selected verification. Production secrets and settings come from environment or optional file; credentials and real financial data were not read. Redis SSL is deployment-configurable. Managed database, backup retention, network segmentation, Hikari tuning, provider release settings and current hosting vendor are unverified.
- Pooled synchronous PostgreSQL, Redis I/O and external calls can constrain throughput. Worker pools isolate some workloads, but scheduled polling and HTTP share the process and database. The current workload does not demonstrate a requirement for separate microservices, AMQP/Kafka or Kubernetes. Revisit isolated workers only after needed independently measured capacity or fault isolation.

## External integrations beyond Plaid

| Integration | Current adapter and boundary | Failure/replacement observation |
| --- | --- | --- |
| Google | `config/SecurityConfig.java:33–38` configures a Google verifier with audience. `service/AuthService.java:54–93` invokes it from the same class that persists users and issues JWTs. | Translate an authenticated issuer/subject claim into a local identity binding. Google key retrieval failure propagates through login. S-01 covers the binding flaw. |
| Exchange rates | `config/CurrencyConfig.java:13–23` wires RestClient with bounded connection/read time. `service/CurrencyConversionService.java:38–106` caches in process, aborts a write when a fresh rate is needed, fetches outside it, then reruns validated state. | Positive isolation of network latency from locked writes. Local rate drift and provider substitution require a typed quote. CurrencyConversionServiceTest and Plaid FX rollback fixtures verify different parts. F-01/F-05. |
| SMTP | `config/MailConfig.java:14–31` configures mail sender; `service/EmailService.java:28–44` translates recovery request into provider mail. | Replace with a scoped recovery sender port if delivery policy needs alternate transport. Provider failure is swallowed and contents may be sensitive. Tests use a mock mail sender rather than send real mail. O-02. |
| Cloudinary | `config/CloudinaryConfig.java:15–27`, `service/CloudinaryService.java:34–77` map multipart input and remote IDs. `service/UserService.java:127–151` owns orchestration. | Profile can use a scoped image storage/cleanup port. Provider latency is outside the user row lock and existing image references are versioned through the DB. No live provider verification. O-02. |
| Optional server AI | `config/AiConfig.java:28–65`, `ai/OpenAiCompatibleAiClient.java:39–81` and `service/MonthlyInsightService.java:83–163`. | Distinguish single synchronous server-key model from native Buddy. Bound output and transport. AI-01/AI-02. |

## High-risk Given/When/Then scenarios for follow-up

| Given | When | Then |
| --- | --- | --- |
| An existing email-based account and a distinct verified provider subject | The latter requests sign-in without explicitly linking | The account remains inaccessible and no session is minted for it. |
| A consumer holds an expired claim and a newer sync succeeds | The older provider call eventually fails | The newer health and cursor remain authoritative. |
| An Item is awaiting repair and the job write fails | A verified repair event is redelivered | Health and job admission either commit together or the pending intent is recoverable. |
| A purchase, repayment, expense credit and imported pending-to-posted replacement | The same valid sync sequence runs repeatedly | Exactly one economic ledger contribution from each eligible entry is reflected consistently in the report and budget projection. |
| A report read paused after fetching an old snapshot | A transaction commits and another read completes | The paused operation cannot publish a value that hides the newer commit. |
| Consent is withdrawn concurrently with admitted provider work | A stale attempt tries to dispatch or deliver | Response follows the explicit consent admission and delivery contract without blocking unrelated balance updates. |
