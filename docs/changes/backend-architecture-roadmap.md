# Backend architecture remediation roadmap

Originating request — Audit the current Fundleaf backend and produce an evidence-backed, independently executable architecture remediation roadmap.

Type — Documentation.

## Requirements

Reconcile the historical backend findings against verified main and distinguish main from the open Accounts PR and other local refs. Document strengths, remaining problems and newly observed risks. Sequence narrow work packages with alternatives, acceptance tests, compatibility, approvals, and enforcement. Scope is documentation only. Commit, publish the branch and open a draft PR if available. Human approval controls merge.

## Acceptance criteria

- **AC-1** Every original finding and independent-review addition has a disposition, evidence and a disposition owner or package.
- **AC-2** The roadmap identifies exact revisions and separates source behavior, PR-only changes, unavailable integration evidence and unknown deployment state.
- **AC-3** Proposed work is independently actionable with dependencies, alternatives, regression gates, rollout and decision requirements.
- **AC-4** The change is documentation only, has a valid change record and passes documentation integrity checks.

## Design and implementation

Applied the implementation workflow and Level 4 architecture review in a dedicated worktree at main `60ef2d19b36535acce539f60931b80e013db280c`. The [roadmap](../audits/fintech-api/BACKEND_ARCHITECTURE_REMEDIATION.md) preserves prior audit baselines, reconciles each finding and proposes incremental work packages ordered by safety and consistency. It distinguishes PR #34 candidate behavior at `1268df0c2e44e7f73aacdf84a2593e72439937b4` and compares divergent local history. Published candidate `de6fe69a5ca7d4076a1970f3fb1a44888cfe3d1a` includes the checkout and ECR follow-up. The legacy identity decision remains pending. It preserves the monolith, existing owner/transaction boundaries, and installed-client behaviors as starting constraints.

## Verification

- **AC-1** Compared all 35 original finding IDs and eight independent additions with the roadmap matrix. Two newly tracked risks are linked to their parent findings.
- **AC-2** Checked main, historical and Accounts Git objects and paths. The reviewed checkout failure, PR #34 test limitations, and unknown deployed state remain explicit.
- **AC-3** Checked the queue for a scope, dependency, design alternative, acceptance checks and compatibility or approval decision for each package.
- **AC-4** Java 17 offline `./mvnw -o --batch-mode -Dtest=ArchitectureTest,ArchitecturePolicyTest clean test` passed all 27 tests against the main backend. Markdown local links, changed paths, whitespace and the change record were checked. PostgreSQL/Redis, native, container and provider verification were outside the documentation changes. CI remains pending on a published candidate.

## Risks, rollout and rollback

Documentation only. Revert this change to withdraw the roadmap. Package risk, migration and approval conditions do not authorize execution. The separate gitlink checkout fix and the independently reviewed Accounts identity disposition are release dependencies.

## Independent review and disposition

Pending fresh independent review of the published revision and human disposition.

### Re-audit scope amendment

The maintainer requested a fresh Level 4 re-audit after PRs #37 and #36 merged, with documentation updates only on this existing draft. The original criteria above remain unchanged. The reviewed main is `afaa656fd40c3fd0f81018fe9d5b56e1d4b862da`, and the original draft head is `0ee3d8a50fb1a19497f85fbdc5b9feb47de967cd`. A dedicated worktree reconciled main without rewriting the draft's history. Independent read-only investigations covered Security/Operations, Ledger/Finance, Banking, and Accounts/module governance. The roadmap incorporates their source evidence and a commissioning matrix. Historic checkout blocker R36 is resolved; R37 is consolidated with S-01; R38 records confirmed recovery recipient logging.

### Re-audit verification

- **AC-1:** Retained the 35 original and eight independent-review IDs. Updated resolution status against current main, including resolved checkout and partial federation and constructor work. Added R38 with source anchors.
- **AC-2:** Verified GitHub squash merges of #37 and #36 before commencing. #34 is also already merged. Hosted service-backed evidence is linked for the #36 merge candidate. Deployment, provider behavior, historical data and installed-client effects remain unverified.
- **AC-3:** Added package ownership, exclusions, overlap rules, multi-agent merge ordering, approval dependencies and definition of done.
- **AC-4:** The reconciled worktree passed 495 Java 17 tests, including 28 architecture tests, with local database suites excluded. No application, test, dependency or migration files were changed relative to refreshed main. The exact command and exclusions are in the roadmap. A separate read-only document reviewer checked counts, links and sequencing. The audit clarifies B2 sequencing and puts purge verification in L1. The reviewer did not repeat the backend test suite.

## Implementation scope amendment

The maintainer authorized implementation on PR #35's existing branch, with
review readiness contingent on the agreed scope and current checks. The
documentation-stage requirements and evidence above remain historical. This
implementation starts from PR head `76a422c4b27de9a0514582419ec337e100a331dc`
and live main `afaa656fd40c3fd0f81018fe9d5b56e1d4b862da`. Architecture review
is Level 4. Implementation and verification use an isolated checkout.

G1 acceptance for the first increment is a separate image lane that boots
the same candidate image against a fresh schema and against a schema
initialized by the base revision. The lane rehearses restoring a disposable
pre-upgrade snapshot and booting the base image again. Keep the Java 17
service-backed verification lane and the configured Java 21 container.

### Work-package tracking

| Package | Disposition and next acceptance gate |
| --- | --- |
| G1 | Checkout repair and Java 17 service-backed lane already present. Image rehearsal added. Requires a successful hosted image run and release-owner confirmation of a supported predecessor and retained artifact. |
| G2 | Actionable for public/log redaction. Probe status changes, diagnostic retention and tested alert routing remain operational decisions. |
| I1 | Blocked on explicit verified enrollment authority, a recovery path for legacy Google-only users and installed-client continuity evidence. Email matching cannot establish binding. |
| I2 | Conditional on ingress and hash-cost evidence plus approval of operational limits and outage behavior. |
| B1 | Actionable for PostgreSQL characterization and transactional design. Persisted fencing, mixed-version worker behavior and the concurrency gate are open. |
| B2 | Fixture work can proceed. Checkpoint and ledger write changes depend on B1, provider contract validation and a disposition for ambiguous events. |
| B3 | Verification fixtures are actionable. Transient verifier HTTP outcomes need the provider-facing decision. |
| F1 | Synthetic financial reference cases can proceed. Amount bounds, owner/period census and any data cleanup need reviewed evidence and applicable policy. |
| F2 | Depends on F1 and spending/limit authority, including suggestion and rounding behavior. |
| F3 | Depends on reference fixtures, valuation date and provider/user override policy. Historical corrections require separate approval. |
| H1 | Actionable for characterization, date/ID tie-breaking and constructor parity. Incompatible route and period behavior requires a versioned decision. |
| C1 | Typed format actionable once key ownership and compatibility are pinned. Freshness work needs a measured race and accepted target. |
| L1 | Actionable per characterized operation; Ledger write changes depend on affected F1/F3 semantics. |
| L2 | Conditional on parity fixtures and measured scan/lock cost. |
| P1 | Conditional on Insights enablement and approved consent ordering, recovery and retention policies. |
| B4 | Measurement can start alongside G2. Write changes depend on B2 and an approved unknown-exchange disposition. |
| M1 | Cutover blocked on F1–F3, reconciled shadow totals, mixed-version rehearsal and explicit cutover approval. |
| B5 | Conditional on a selected second provider and approved overlap policy. |

### G1 verification and rollout

The rehearsal boots the current Dockerfile against fresh PostgreSQL 16 and
Redis 7, checks the status and logical success of the existing health
response, and compares Flyway history after upgrading from the PR base
image. It restores the synthetic pre-upgrade PostgreSQL snapshot into the
disposable database, boots the same base image, and compares migration
history again. This is a restore rehearsal. An image-only rollback against
an upgraded schema and use of the actual retained release artifact require
separate compatibility evidence. The network is internal and uses no
production credentials or provider calls. The PR job has no deploy step.

- Java 17 offline Maven baseline passed 495 tests, including 28 architecture
  tests. Database integration suites and application context smoke were
  excluded. The existing hosted engineering workflow succeeded on the
  original PR head (run 47751116112).
- Shell syntax and whitespace checks passed locally. Local image execution
  was blocked by the unavailable Docker daemon; starting OrbStack from the
  sandbox failed with a permission error. Run the new job on the pushed SHA.

### Implemented slices and revised verification

- **G1:** The first hosted image run (47751116112 was baseline CI; the first
  image job was 146725287526 on run 47846991410) reached the app and exposed
  its default validation-only migration mode. The lane now uses the app's
  explicit migration opt-in on disposable fresh and upgrade databases, then
  probes startup in validation-only mode. It also probes the restored base
  in validation-only mode. The Fly configuration and deployed runtime
  settings are outside this rehearsal.
- **G2:** The public probe retains its existing response status and success
  flag on database failure and omits the exception reason. Lease and cursor
  milestones omit coordination identifiers. Commit logging still runs after
  the database commit. Recovery delivery retains a failure class without
  logging recipients, message bodies, or provider exception messages.
  Remaining work includes provider error mapping, webhook retention, bounded
  readiness and queue alerting.
- **H1:** Transactions now sort by date descending, then ID descending,
  with the same owner-scoped offset pagination. The integration fixture
  covers two tied dates on separate pages and another owner's matching date.
  Offsets may move when writes occur between requests. The existing preview
  index uses an ascending ID tie-break, so an owner-scoped query-plan check
  remains open. Wire-period and constructor work also remains open.
- Final local Java 17 offline non-database suite passed 498 tests including
  architecture gates and the public probe and mail-redaction cases. The
  sandbox refused PostgreSQL shared memory during disposable cluster
  initialization, so real database, Redis and pagination verification rely
  on the hosted backend lane. No wire fields or migrations changed.
- **B1:** The sequence adapter now requires a transaction template and has
  no transactionless execution path. The runtime composition keeps its
  existing transaction manager and lock order. Unit doubles now enter
  through the transaction callback. The existing boundary and fencing
  suites cover the affected write seam. Repair/job admission atomicity,
  post-repair stale-result fencing and disconnect/admission handling remain
  in B1. No B2 checkpoint semantics or ledger mutation order changed.
- **G1 follow-up:** The second hosted rehearsal (job 146730222082)
  applied migrations and then hit the runtime's Plaid encryption-key
  startup guard. The rehearsal now generates ephemeral Plaid and JWT
  keys and passes them only to its app containers. The Docker network
  remains isolated and both artifact versions use the same keys during
  the rehearsal.

### F1 income association increment

Income creation accepts the legacy optional budget field and retains the
owner and month validation and idempotency fingerprint. It no longer persists
a budget association or override on the income row, matching the update path
and V15.1. Expense associations and stored spending delta behavior remain
covered by the existing integration suite. The new endpoint regression
flushes and reloads the income and budget to verify detachment and zero
spending. Local Java 17 non-database suite passed 498 tests. The new
PostgreSQL case requires hosted verification. No historical rows change.
Amount bounds, the reference corpus, and the association census remain open.

### B1 repair and admission increment

Manual and webhook repair commit the item health change and new queue
ownership together. Repair invalidates the previous job claim while
holding the item lock; the ordinary claim predicates reject stale job
success and action-required results. Expiry also commits job and item
state together. Request admission locks the item before writing the job
and reports a concurrently removed item as not found. The changes use
existing queue and lease fields and introduce no schema migration. The
regression exercises old and new claims across repair. Runner item-lease
diagnostics and full barrier verification remain open, so B2 write
integration remains gated. Locally, 498 Java 17 tests passed. The previous
F1 revision passed hosted engineering verification (run 47851084928).

### G2 provider response redaction

Gateway exception messages omit raw provider error text and unstructured
response bodies. The Banking HTTP adapter retains status 502 and supplies a
fixed public reason. Classification still uses the upstream status and
diagnostic code. The updated regressions assert safe public messages and
classification parity. Local Java 17 verification passed 499 tests.

### F1 finite input and valuation increment

Transaction create and edit reject explicitly supplied nonfinite amounts,
and new FX results must be finite before persistence or budget deltas.
Budget create, edit and suggestion application reject nonfinite limits.
Finite values retain the existing wire types, scale, and rounding rules.
Range ceilings and reference contract decisions remain open. Local Java 17
verification passed 500 tests, including the nonfinite transaction
regression and the revised provider-response expectations.

### Scope decision and runner lease fencing

The maintainer explicitly deferred I1 legacy Google-only identity binding
and recovery. The existing release concern S-01 remains documented. This
PR does not change the sign-in or recovery policy.

B1 repair now invalidates the item lease and the job claim together.
Runner diagnostic writes check the current token and expiry in the update
statement. A failure to acquire a lease cannot issue an item health write.
The concurrency fixture checks that stale workers leave the newer snapshot
intact and repair revokes the lease without overwriting the checkpoint.
The existing local non-database gate passed 500 tests. Real PostgreSQL
verification and a mixed-version worker rollout rehearsal remain open.

### H1 constructors and F1 financial reference

Setup and income baseline records enforce invariants on direct
construction. Factory precedence, existing HTTP error mappings and
zero-based periods remain covered. The financial report reference fixes
expected USD results for a stored foreign-currency purchase and refund,
and confirms that a repayment remains in the ledger while it contributes
zero to report and budget totals. Local Java 17 verification passed
502 tests. The PostgreSQL report fixture awaits hosted verification.
The prior B1 revision passed all four hosted checks (run 47857430794).

### B2 provider page validation

The sequence rejects blank or repeating continuation checkpoints before
calling the commit adapter, including multi-page cycles. A valid empty
final page can retain the prior checkpoint. The Plaid gateway requires
the documented boolean continuation and transaction arrays and rejects
invalid primary transaction/removal IDs, nonnumeric or nonfinite amounts,
and observations with no usable date. Malformed pages produce retryable
classified errors without applying earlier staged pages. Local Maven
verification passed 505 tests. Ambiguous cross-item identity and removals,
the total sequence limit, and PostgreSQL evidence remain open.

Provider contract: https://plaid.com/docs/api/products/transactions/#transactionssync

### G2 operational redaction and B2 cross-owner identity

Lease acquisition and webhook verification logs omit tokens, verifier
key IDs and exception messages. Existing dead-letter persistence and HTTP
behavior are preserved pending the retention decision. An insertion
collision with no owner-scoped row now aborts the sequence; it can no
longer advance the cursor while dropping the observation. The unit
fixture tests the classified failure and the PostgreSQL fixture checks
rollback of an earlier insert, budget changes and the checkpoint.
Same-owner cross-item reconnect and removal authority remain open.
Local Maven verification passed 506 tests.

### C1 typed cache format

The two known caches use separate concrete response types in new versioned
namespaces. The serializers disable polymorphic decoding and reject
incompatible objects, so malformed entries fall back to PostgreSQL. Redis
error logs omit keys and payload details. The real-Redis regression seeds an
incompatible value and checks recovery. Local Java 17 verification passed
506 tests. Cache prefixes and TTLs require no data migration. Mixed versions
use independent caches during rollout; complete the rolling update and
allow the old keys to expire before relying on cross-version cache freshness.
Rollback can encounter old keys until their TTL expires. Read-after-write
freshness and the stale-fill race remain open pending an agreed target.

### B3 reject invalid webhook claims before network lookup

Unsigned timestamp and raw-body hash checks can reject invalid webhooks
before a verification-key lookup. Acceptance still requires the ES256
signature and a fresh timestamp after lookup. Tests with actual signatures
verify stale and body-mismatched notifications require zero key fetches.
The existing HTTP outcome is preserved. Dedicated transport deadlines,
bounded uncached-key admission and provider retry classification remain open.
Local Maven verification passed 506 tests.

### L1 currency command transaction boundary

The currency command now enters through its transactional runtime facade.
The HTTP handler translates the same request and response and the use case
still locks the owner before checking financial state and scheduling
eviction. Direct callers of the facade get the same transaction boundary.
An integration fixture injects an after-write failure and proves rollback.
Local Java 17 verification passed 506 tests. Remaining L1 slices and the
hosted PostgreSQL regression remain open.

The first integrated hosted run (47881461995) passed the change record
and release-image checks. Backend verification ran 986 tests with five
skipped and one failure. The recurring Redis fixture still expected
polymorphic class markers that the typed format removes. The fixture now
checks plain JSON, a real cache hit and the existing TTL and eviction rules.

### L1 account write boundaries and F1/F3 census

Account setup and monthly-income writes now use transactional runtime
entry points like standalone currency updates. HTTP mappings and
application lock ownership stay the same. A PostgreSQL account-purge
fixture exercises rollback after ledger, budget, account and Banking
deletion and durable revocation admission. Local Java 17 verification
passed 506 tests, including all architecture gates.

The [financial association census](../audits/fintech-api/financial-association-census.sql)
reports aggregate owner/month association and base-currency anomalies
inside a time-limited read-only transaction. The release rehearsal checks
it against a disposable fresh schema. Historical rows were not queried
or modified. A populated, approved dataset is still needed for a census
of historical anomalies and any proposed cleanup.

### B3 verification transport and key expiry

Verification-key requests have a dedicated transport with configurable
positive connect/read deadlines (2 s and 4 s defaults). The Link and
sync transport keeps its existing deadlines. The verifier rejects a key
whose ID differs from the requested ID and caps the local key-cache
lifetime at the provider's declared expiration. Signed fixtures verify
both checks. Local Java 17 verification passed 508 tests. Miss
concurrency and the provider-facing outage response remain open.

### C1 observable Redis eviction

Hosted run 47884113139 reproduced a stale cache key immediately after a
successful mutation. Spring Data Redis 4 can complete default cache
eviction asynchronously with Lettuce. The cache manager now uses immediate
writes so the existing after-commit callback waits for eviction or the
configured Redis error/timeout. Cache operations still fail open. Puts
also use synchronous acknowledgment and can incur the Redis command
timeout; the outage fixtures cover the fallback. A reader already holding
an older PostgreSQL snapshot can still repopulate the cache. That separate
freshness guarantee remains open.

### Independent review remediation

The maintainer authorized remediation and merge after readiness is verified.
The Level 4 review started from head `86a765b4ef3891621b6b02a256f2be78aed49482`
and base `afaa656fd40c3fd0f81018fe9d5b56e1d4b862da`. Hosted run
47885112267 passed all four jobs at merge candidate `ab21ca9e`.

- **PR35-01 (High):** Scheduled admission bypasses its Spring transaction
  proxy and calls a pessimistic lock without a transaction. Verify durable
  admission through the scheduler with no caller transaction.
- **PR35-02 (Medium):** Repeated manual completion can revoke live
  post-repair ownership. Verify the old claim is fenced during a real
  reactivation and an active-item callback preserves replacement ownership.
- **PR35-03 (Medium):** Terminal pages bypass progress validation. Verify
  malformed terminal responses never commit staged changes and valid empty
  responses preserve the current checkpoint.

Legacy Google-only account binding and recovery remain deferred. Fresh
independent review of the remediation and CI for the updated candidate are
required before merge.

Scheduled reconciliation now opens one transaction per item admission,
preserving item-before-job lock acquisition and avoiding locks across the
whole batch. Manual completion locks the owned item and replaces ownership
only on a transition from reauthentication required. Active-item completion
keeps proactive refresh and coalesces subsequent work through ordinary
admission while the current worker retains ownership. The existing callback
has no repair-session ID, so this preserves replay safety for live claims
without promising strict request deduplication after a sync completes.
Terminal validation preserves empty initialization and a final empty page
that explicitly returns the current checkpoint. It rejects missing progress
after staging and disallows revisiting an earlier checkpoint at commit.

Verification includes the PostgreSQL scheduler entry point without an
ambient transaction, replacement lease preservation, and sequence-level
atomicity tests. The mixed-worker rollout and broader roadmap packages
retain the outstanding gates documented above.

Java 17 targeted verification passed 44 unit and architecture tests at
`30c6427b` with Mockito preloaded as a JVM agent. An independent source
review found no blocking issues in the implementation and the published
files matched the reviewed source. Hosted run 47893394302 passed the client,
change-record and image jobs. Its backend job ran 990 tests with five
skipped and rejected one pagination fixture whose seed returned the same
cursor as its input despite carrying ledger changes. The seed now advances
from a distinct checkpoint, preserving the original restart and replay
assertions. Additional coverage exercises missing-cursor initialization and
checks that malformed terminal provider data leaves the PostgreSQL ledger
and checkpoint intact. Final candidate CI and independent verification
apply to this increment. Cross-item identity/removal authority and the
mixed-worker rollout rehearsal remain gates for the broader Banking roadmap.
