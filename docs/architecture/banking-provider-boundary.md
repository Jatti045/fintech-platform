# Banking provider boundary

Baseline `cca5d24`. Plaid remains the production provider. The existing `/api/plaid` routes, request and response payloads, storage layout, and retry records remain compatible with the installed app. The migration registry stays partial while PostgreSQL and native-device parity are unverified and the ledger still uses the existing Plaid-shaped persistence model.

## Original coupling and current call paths

At baseline, `PlaidService` called Plaid, stored raw pages in worker memory, opened the final write transaction, and owned link, health, and disconnection methods. `PlaidConnectionService` called it directly for exchange and read the raw response. The sync driver depended on that same service for pagination and persistence. `PlaidController` presented JPA items, verified webhook bytes, and dispatched queue writes. Account deletion referenced the Plaid item DAO and revocation job service directly. The Profile and health hooks each loaded the native Link SDK and handled its callbacks. Reporting and Finance Buddy consumed normalized financial facts before the migration and still do.

| Entry point | Current path and boundary |
| --- | --- |
| Link capability and session | `PlaidController` calls `BankConnections`. `ManageBankConnections` checks the actor and the pure sandbox/live-owner rule before calling `BankLinkGateway` for a session. |
| Token exchange and replay | `ManageBankConnections` asks `ConnectionStore` to reserve the token digest in a committed transaction. Only the reserving owner may exchange it. The gateway returns a provider reference and credential. Protection runs once before registration. The store locks the owner, then the provider reference, writes the item and initial sync job, and marks the attempt connected in one transaction. A separate compensation transaction locks the same provider reference and queues encrypted revocation only when local registration is absent. A committed attempt replays its local connection and job. |
| List, manual refresh and repair | `BankConnections` checks actor ownership and presents connection and queue summaries. Repair reuses the encrypted credential through the update-mode adapter. Reactivation and follow-up sync enqueue retain their two existing transaction boundaries. Manual refresh records queue work after the owner-scoped lookup. |
| Verified webhook | The controller verifies the original body string and Plaid header before parsing. `PlaidWebhookEventAdapter` decodes provider events and invokes `HandleBankEvent`. The application decides whether to queue sync, update health, or remove a remotely revoked item. The health update and subsequent queue operation keep the previous transaction boundaries. Valid but malformed payloads are dead-lettered and acknowledged. A durable queue failure propagates so Plaid can redeliver. Legacy update codes preserve their prior handling. |
| Sync claim and retry | The bounded scheduler claims through `SyncJobs` and invokes `ProcessSyncJob`. The application renews the job lease, runs the item sync, and uses the result to complete, retry, require action, or fail the claim. SQL retains request coalescing, generation and lease predicates, backoff, and stale-work recovery. |
| Item lease and page fetch | The driver retains the local mutex, bounded distributed wait, and item lease. Each lease mutation goes through the separately proxied `SyncLeaseStore` with `REQUIRES_NEW`. Before each page, the driver renews the job and item leases. `BankSyncSequence` fetches through `BankTransactionFeed` and stages typed pages in memory. The bounded pagination-mutation recovery discards staged pages and restarts from the original checkpoint. |
| Sequence apply | `JdbcSyncSequenceStore` prepares applicable rates before taking writer locks. In one transaction it locks the owner, locks and fences the item, checks the original checkpoint, applies ordered additions, modifications and removals with page flushes, reconciles transfers, and advances checkpoint and sync health. The store reuses the pending-choice bridge and existing classification and budget writes. Financial cache eviction remains after commit. |
| Disconnect and delete account | Disconnect locks the owner before looking up the item, flushes, writes encrypted revocation work, and removes the local item. `JpaUserAccountAdapter` uses `RemoveOwnerBankConnections` to enqueue revocations before dependent rows are removed and remove connections at the existing point in the deletion transaction. The scheduled revocation worker claims and releases SQL work independently of the remote request. |
| Mobile link and repair | Both flows use `openBankLink` and the typed native port. Only `plaidNativeBankLink` loads the native SDK. Profile uses `useBankConnections` for list, refresh, capability, link and disconnect. Health keeps the existing Redux and RTK Query paths. A stale auth session or a completed/cancelled Link lifecycle cannot exchange or complete a subsequent native callback. |

## Ownership and production selection

| Contract or data | Owner and implementation |
| --- | --- |
| `BankConnections`, `HandleBankEvent`, `ProcessSyncJob` | Application-owned inputs. `BankingConfiguration` assembles `ManageBankConnections`, `ApplyBankEvent`, and `ExecuteSyncJob`. |
| `BankLinkGateway`, `BankTransactionFeed`, `BankRevocationGateway` | Application-owned provider capabilities. `BankingConfiguration` selects `PlaidBankGateway` for link, exchange, repair, and transaction pages, and `PlaidRevocationAdapter` for revocation. `PlaidConfig` supplies the existing credentials, environment and transport timeouts. |
| `ConnectionStore`, `ConnectionHealthStore`, `RemoveOwnerBankConnections` | `JdbcBankConnectionStore` adapts existing JPA items, registration SQL, encrypted credentials, queue operations and account-deletion participation. |
| `SyncSequenceStore`, `SyncJobs`, `SyncLeaseStore`, `SyncConnectionState`, `RevocationJobs` | The PostgreSQL adapters keep transaction propagation, job and lease data, owner checks and write fencing. Status strings and job keys retain existing storage and API semantics. |
| Local connection ID, local ledger ID, attempt ID and queue generation | Fundleaf owns these values. Provider connection, account and transaction references use `BankReference` with a provider namespace. The existing storage adapters support the Plaid namespace. |
| Sync checkpoint and access grant | Provider-owned opaque values. Fundleaf controls when the checkpoint becomes durable and stores the access grant encrypted. Public tokens are single-use proofs, and reservations store their digest. |
| Accounting policy | The Plaid adapter translates taxonomy and institution evidence. Banking domain code classifies repayments and signed refunds and selects mutually unique transfer pairs. Ledger infrastructure retains the existing normalized amounts, currency conversion, reporting period, user override and budget persistence behavior. |

## Compatibility and remaining coupling

No Flyway migration was added or modified. Retaining the existing tables preserves credentials, cursors, attempt digests, job state, transaction-source IDs and historical categorization overrides. Compatibility presenters preserve the mobile field names and state values, including the presentation of an active claim as `SYNCING`.

Provider-specific design includes Plaid Link, webhook verification and taxonomy, the transport adapter, the legacy routes, and the storage mappings for Plaid columns. Existing ledger repository methods, stored provenance, pending-handoff SQL and categorization account predicates use Plaid-shaped fields. The outer ledger writes reuse the existing classification and currency services. Queue keys still use the Plaid item reference, and the lease and health adapters bridge to the legacy item model. These are explicit transition points, particularly for concurrent provider namespaces. Banking application and domain code use neither those implementations nor framework/wire objects. Architecture checks also guard the concrete controller, worker and adjacent feature entry points against direct provider and persistence access. A fake provider drives the real sequence use case through import, checkpoint advancement, pending replacement and a sequence restart.

## Adding a provider and moving existing users

1. Implement the relevant link, feed, and revocation ports. Translate its native authentication, error and transaction data into the banking contracts. Add its authenticated webhook and native mobile adapter if it provides those interfaces.
2. Add a persistent provider discriminator and provider-aware uniqueness for external connection, account and transaction references. Backfill existing rows as Plaid. Update source lookup, jobs, leases, pending links, reauthorization and revocation routing. Key work by local connection ID or by the full namespaced reference.
3. Select the provider in composition for each connection. Keep the same banking use cases, financial rules and reporting queries. Verify both providers can use identical raw IDs without sharing a queue, a checkpoint or a ledger identity.
4. Treat moving an existing user as a distinct migration. Link and validate the new provider connection separately, establish account correspondences, and stage overlapping history without counting it. Use reliable references and a cutover checkpoint or date when the providers supply them. Hold ambiguous matches for review instead of merging based on amount and date alone.
5. Preserve existing ledger IDs, overrides, budget links and pending-to-posted associations for confirmed matches. Import only uncovered history, compare monthly totals and checkpoint/replay outcomes, and revoke the old credential through the durable queue after the cutover is confirmed.

## Verification

| Command | Observed result |
| --- | --- |
| Java 17 `./mvnw -o clean verify`, excluding database-backed classes and supplying the installed Mockito agent | 460 tests passed, including 27 architecture tests, the Spring composition test, Plaid mapping and webhook verification, sync rollback and cache commit-boundary unit tests. The executable JAR was built. |
| `google-java-format --dry-run --set-exit-if-changed` on changed Java files | 98 files checked. |
| `./node_modules/.bin/jest --runInBand --watchman=false` and `./node_modules/.bin/tsc --noEmit` | 652 tests passed across 66 suites. TypeScript checking passed. |
| `./node_modules/.bin/eslint .` and Expo lint | Zero errors. ESLint reported 100 warnings. A negative ESLint probe rejected static imports, dynamic imports and direct `require` calls to the SDK outside the adapter. |
| `expo export --platform all --max-workers 2` with dotenv disabled and a loopback fixture API URL | Android and iOS JavaScript bundles and the web export succeeded. |
| Disposable PostgreSQL `initdb` and the selected banking integration suites | Initialization failed on the `shmget` system call with `Operation not permitted`. JDBC to the planned loopback test port was also denied. Database integration assertions did not execute. |

The non-database suite used Surefire with the Mockito Java agent supplied through `-DargLine` because automatic attachment is restricted in this environment. The database run used an isolated test URL and omitted inherited banking credentials.

Database verification still needs to cover migration startup and upgrade, connection/compensation SQL and the account deletion outbox, claim and stale-worker fencing under real concurrency, rollback of persisted ledger and checkpoint changes, pending handoff across pages, deduplication, repayment and refund accounting, and cache eviction with PostgreSQL and Redis running. The Spring composition test verifies the banking graph and the presence of transaction proxies with test doubles. Native Link still needs a device smoke test with a Plaid Sandbox connection.
