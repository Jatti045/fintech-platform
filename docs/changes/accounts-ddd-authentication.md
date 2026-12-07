# Accounts domain and authentication remediation

Originating request: maintainer-directed Accounts DDD implementation, controlled User creation and encapsulation, and independent validation of 21 follow-up findings. The PR is [#34](https://github.com/Jatti045/fintech-platform/pull/34). No separate issue was identified. Type: refactor, security remediation and correctness fixes.

## Requirements

This record reconstructs the original requests retrospectively. It does not redefine their acceptance conditions or imply approval of deferred security decisions.

1. Apply the Accounts DDD plan incrementally. Make profile image, consent, onboarding, currency and account deletion responsibilities explicit while preserving existing business behavior and database durability.
2. Make ordinary User construction use named password and federated factories. Restrict the ORM constructor and remove generic setters. Keep framework-managed state and credential updates protected, preserve historical states, and migrate fixtures without recreating public mutation hooks.
3. Independently validate the follow-up findings and remediate confirmed issues that can safely be addressed. Prioritize authentication, registration concurrency, privacy and consistency. Separate transport from policy, introduce abstractions with demonstrated value, and preserve compatibility with existing installed clients where safe.
4. Verify security, failure, consistency and persistence paths. Report deviations, unresolved decisions and unverified tests explicitly. The original requests did not authorize deployment or destructive changes.

Scope includes Accounts orchestration, affected application boundaries, current-user summaries, authentication and credential handling, profile asset lifecycle, consent and setup, relevant financial facts, tests and design reports. Exclusions include client changes, database migrations, financial algorithm changes, broad ORM replacement, unrelated domain redesign, and speculative events. Stable Google subject enrollment and historical account recovery remained open decisions. This PR must not be treated as closing the underlying identity-binding finding.

## Acceptance criteria

The IDs below organize the original requirements retrospectively.

- **AC-1:** Named factories enforce applicable identity, provider and initial credential invariants. Ordinary callers cannot bypass construction or expose public setters. Existing Hibernate hydration, IDs, timestamps, locking and historical state continue to work.
- **AC-2:** Profile image, currency, onboarding, consent and deletion operate through explicit responsibilities. Owner checks, financial eligibility, consent withdrawal ordering, local atomicity, and durable external cleanup remain intact.
- **AC-3:** Password and Google authorization preserve existing security guarantees. Signup races respect the unique constraint and identify only the expected duplicate. Failed Google inserts cannot mint a session. Google identity linking must not infer historical subjects from email, and unresolved compatibility or recovery must be disclosed.
- **AC-4:** Existing password rotation, reset, revocation and wire contracts remain functional. New passwords obey a consistent policy. Credential material is restricted to legitimate paths and omitted from ordinary serialization and request-failure logs.
- **AC-5:** Framework dependencies stay outside new pure policy. Tests cover the new contracts and provide evidence for compatibility and concurrency. Every follow-up finding has an evidence-based disposition and any remaining release blocker is explicit.

## Design and implementation

### Baseline and evidence

Implementation commit: `23e7629edad22dfa477f9151cf3d0c8b7e4ece01`. Its parent and PR merge base are `22bd774cc6f7d0843d96d5baed9bebf6a9c1d189`. The implementation diff contains 74 files, including two architectural reports and substantial formatting and fixture churn. This handoff was prepared from a clean local `main` checkout at `60ef2d19b36535acce539f60931b80e013db280c`; compare the current PR candidate again because main has advanced from the implementation merge base. GitHub confirmed the PR is open on the expected branch and implementation SHA.

The [DDD plan](../architecture/USER_DOMAIN_DDD_REFACTORING_PLAN.md) describes the initial objectives and prior baseline. The [remediation report](../architecture/USER_DOMAIN_DDD_REMEDIATION_REPORT.md) contains the source-evidence register and disposition for all 21 follow-up findings. For review procedure, use the [workflow on main](https://github.com/Jatti045/fintech-platform/blob/main/docs/engineering/workflow.md), the [repository instructions](https://github.com/Jatti045/fintech-platform/blob/main/AGENTS.md), and the [independent review skill](https://github.com/Jatti045/fintech-platform/blob/main/docs/engineering/skills/pull-request-review/SKILL.md). The governance files landed on main after the implementation branch diverged.

### What was deficient and what changed

| Area | Baseline and implemented design | Primary paths relative to the backend Java package |
|---|---|---|
| Aggregate and persistence | The mapped User exposed a public default constructor, generic setters, and inverse collections. It now has a protected ORM constructor, private fields, named provider-specific creation and explicit state transitions. Hibernate field access and existing mappings preserve ID and version management. Removed inverse collections were unused by the modified workflows; verify this against other consumers. | `model/User.java`, `repository/UserRepository.java`, `useraccount/domain/` |
| Profile and image lifecycle | The image pair has a validated value for new attachments. Existing one-column records can still hydrate. The profile store locks, mutates and schedules cleanup in the short local transaction. External uploads remain outside that write transaction, with compensation attempted when attachment fails. | `useraccount/infrastructure/persistence/ProfilePictureStore.java`, `useraccount/application/UserApplicationService.java`, `useraccount/adapters/persistence/JpaUserAccountAdapter.java` |
| Settings and consent | Named currency and setup operations replace setters. Three uppercase letters are the invariant on new currency assignments. Setup retains its stricter membership and financial checks. Server insight permission derives from the current disclosure and authoritative account state. Withdrawal retains the earlier receipt version and existing ordering. | `shared/domain/CurrencyCode.java`, `currencyupdate/`, `accountsetup/`, `service/AiPrivacyService.java`, `service/MonthlyInsightService.java` |
| Deletion and summaries | The application now explicitly sequences lock, cleanup intent, child purge and account removal via a port. The adapter retains coordinated delete ordering. Login, registration and current-user responses share summary composition. | `useraccount/application/ports/AccountDeletion.java`, `useraccount/adapters/persistence/JpaAccountDeletion.java`, `useraccount/infrastructure/persistence/AccountSummaryReader.java`, `useraccount/infrastructure/web/UserSummaryMapper.java` |
| Authentication | The old web service mixed HTTP, Google SDK, JPA, session issuance and policy. The migrated façade maps HTTP and owns the transaction. `AccountAuthentication` orchestrates password and Google paths through application-owned account and token ports and the existing hash port. The Google adapter translates token evidence. Recovery keeps its existing challenge and transaction boundaries. | `controller/AuthController.java`, `useraccount/infrastructure/web/AuthService.java`, `useraccount/application/AccountAuthentication.java`, `useraccount/application/ports/`, `useraccount/adapters/identity/GoogleIdentityVerifier.java` |
| Race handling and secrets | Insert flush is explicit. Only PostgreSQL unique violation 23505 on `users_email_key` maps to the duplicate contract. Google insert losers return 409 and no session. Local account lookup uses canonical email; legacy Google lookup remains exact. Password hashes lack a bean getter and authentication adapters query them after locking. New-password policy enforces the existing six-character, 72 UTF-8 byte recovery boundary across signup, change and recovery. Failure logs avoid raw exceptions. | `useraccount/adapters/persistence/JpaAuthenticationAccounts.java`, `repository/UserRepository.java`, `service/PasswordRecoveryService.java`, `security/JwtAuthenticationFilter.java`, `exception/GlobalExceptionHandler.java` |
| Architecture enforcement | Added checks for controlled User creation, absence of public setters and hash getter. Updated policy fixtures for moved responsibilities and permitted charset types for pure UTF-8 length validation. Removed stale architecture baseline entries. | `src/test/java/.../architecture/`, `src/test/resources/architecture/` |

Accounts owns account identity, profile, credentials, settings and consent. Banking owns provider coordination, and Ledger/Budget/Income retain financial state. Domain operations own local invariants; application workflows own authorization and cross-record ordering. Ports separate application policy from Spring Data, JWT and SDK types. This applies aggregate boundaries, information hiding, dependency inversion, cohesive use cases and constructor injection. It does not make the legacy mapped User framework-free.

Alternatives considered: a pure User plus mapper would require historical hydration and lock/version parity without a proven near-term benefit. A strict embedded ProfileImage would impose a new rule on historical records. A broad catch would hide unrelated integrity errors. Automatic linking or a case-insensitive migration would risk selecting the wrong historical row. Event infrastructure would add delivery complexity to existing durable jobs and atomic operations. Login throttling, provider orphan reconciliation, and a shorter consent lock were deferred pending operational evidence or explicit contracts.

## Verification

| Criteria | Executed evidence | Still required |
|---|---|---|
| AC-1, AC-4 | AccountStateTest, architecture checks, credential/privacy checks and a temporary Hibernate/H2 smoke test passed on the implementation working tree. The smoke test covered persist, hydrate, versioned profile update, preservation of credential and session generation, and absence of the hash in JSON. | PostgreSQL mappings and session/password regressions. |
| AC-2 | Application/state and adjacent currency/insight tests passed in the Java suite; new or adapted integration cases cover legacy images, rollback and related concurrency. | Run deletion, cleanup, currency, setup, Redis and consent integration assertions on disposable services. |
| AC-3 | AccountAuthenticationTest, GoogleIdentityVerifierTest and JpaAuthenticationAccountsTest exercised rejection and conflict paths with synthetic evidence. A PostgreSQL signup concurrency test was added. | Real conflict translation, successful and losing commit behavior, Google-only compatibility and stable subject policy. |
| AC-5 | Final historical clean Java 17 run reported **492 passed**, including architecture tests. Formatting and whitespace verification were reported passing. The earlier 469 and 479 counts were intermediate stages. This handoff checked the Git diff and ECR only. | Fresh independent review and CI evidence on the final PR revision. |

From `fintech-api/`, use Java 17. The historical non-database command was equivalent to:

```sh
./mvnw clean test '-Dtest=*,!**/integration/**,!*IntegrationTest,!FintechApiApplicationTests'
./mvnw --batch-mode -Dtest=ArchitectureTest,ArchitecturePolicyTest clean test
```

The first historical run used offline Maven and passed the locally cached Mockito core JAR as a Java agent to Surefire because self-attach was restricted. For full verification provision the isolated test services described in `fintech-api/src/test/README.md`, then run `./mvnw --batch-mode -Dtest.requireRedis=true clean verify`. The previous targeted integration attempt reached 134 cases across auth, signup concurrency, recovery, session revocation, provisioning, UI-facing API contracts, currency, consent, profile/account concurrency, User persistence and Redis. All stopped at context/database setup because PostgreSQL shared memory was denied and Docker was unavailable. Those assertions have no passing evidence. The H2 probe was temporary and does not establish PostgreSQL locking, constraint or Redis parity. Check the PR's GitHub Checks tab for final-revision CI results.

## Risks, rollout and rollback

No schema migration or client change is included. Confirm the PostgreSQL constraint name on the target schema, owner locking and rollback behavior, and installed-client handling of invalid Google claims, 401 and 409. A previously implicit Google entry into a password account is intentionally denied. Google-only accounts still use exact email resolution, which is a release-sensitive residual risk. Full subject binding needs an explicit recovery/linking policy, verification and rollout for historical accounts. Do not infer existing subject bindings.

Confirm privacy behavior beyond the application logger, including infrastructure output. Keep authoritative consent admission and test concurrent opt-out. Profile uploads interrupted between provider success and durable local recording can still leave orphans. Reverting the code needs no schema rollback, but reverting auth hardening can restore the original cross-provider path. Rollback requires separate security review and authorization.

## Independent review and disposition

**Pending independent review, remediation, final verification and human approval.** Start from the PR URL in a fresh session and verify the head, base, complete diff and current CI rather than trusting this record. Review at least Level 3 and escalate if the breadth of the aggregate and cross-module changes warrants it.

Prioritize Google claim handling and the legacy trust boundary, transaction proxy/rollback behavior on duplicate creation, session-generation timing and locks after credential lookup, legacy profile image compatibility and durable cleanup, deletion failure atomicity and FK order, currency and onboarding compatibility, consent isolation, response parity, privacy, and architecture baseline counterexamples. Compare the full diff and use a whitespace-insensitive companion diff to distinguish formatting churn. Report how any difference between the original merge base and current main affects the review. Keep reviewer findings, remediation, final SHA and approval pending until independently verified.

### Independent review of PR #34

Applied pull-request review, implementation, and Level 4 architecture review. Reviewed head 6657106381b9352766936713892fb9443da36b69 against merge base 22bd774cc6f7d0843d96d5baed9bebf6a9c1d189. GitHub CI checked merge candidate d151b849cdf0758f4d85dcd2694749c7e3e6aa83 against main 60ef2d19b36535acce539f60931b80e013db280c. Main advanced in governance and CI files. The local implementation plus the byte-matched GitHub change record reconstructs the reviewed tree. Local merge-tree reported no conflicts.

| Finding | Evidence and impact | Disposition |
| --- | --- | --- |
| AR-01 · High · High confidence · Residual security defect | AccountAuthentication.loginWithGoogle selects existing Google accounts by email. The verified subject is required as evidence and discarded for local identity binding. Email ownership can change. | Merge blocker. Establish subject binding and an approved legacy access policy, or approve containment before integration. Cover distinct subjects with the same historical email, subject continuity after an address change, and recovery. Legacy enrollment and schema changes remain outside scope. [Google identity guidance](https://developers.google.com/identity/openid-connect/openid-connect) |
| AR-02 · Medium · High confidence · Confirmed input-handling defect | GoogleIdentityVerifier used the SDK combined parse-and-verify operation. Malformed compact data can throw an unchecked exception handled using its message, and malformed JSON can throw IOException and reach the 500 handler. | Split parsing from signature and claim verification. Both malformed cases now return the existing invalid-token response. Provider key retrieval errors still propagate. Added adapter tests for both malformed cases and provider failure. The onboarding fixture substitutes verified identity at the adapter. |
| AR-03 · Medium · High confidence · Confirmed privacy gap | Hibernate 7.2.4 SqlExceptionHelper logs raw PostgreSQL messages before exception translation. Duplicate signup messages expose email, and other failed statements can include row values. | Disabled raw Hibernate JDBC error logging in application.properties. Exception translation is preserved. Raw database diagnostics are reduced. Added an output assertion to the PostgreSQL signup-race test. Database-server and infrastructure logging still require operational verification. |
| AR-04 · Medium · High confidence · Confirmed test gap | AuthRegistrationConcurrencyIntegrationTest synchronized only worker start. One request could complete before the other ran its duplicate precheck, allowing a pass without exercising the database conflict. | Moved the barrier to real password encoding after the precheck. Both requests must now reach the insert. PostgreSQL execution remains pending. Google conflict/no-token has application coverage and needs database-backed verification. |
| AR-05 · High · High confidence · Pre-existing CI blocker | All jobs in the [reviewed run](https://github.com/Jatti045/fintech-platform/actions/runs/47742904404) failed during checkout. The unchanged sites/fundleaf-budget gitlink has no corresponding .gitmodules entry. | Resolve checkout configuration separately and rerun all gates. Site changes are outside Accounts scope. |

| Criteria | Independent assessment |
| --- | --- |
| AC-1 | Named factories establish provider and credential defaults. No removed inverse collection caller was found. Field-access mapping and version fields are retained. Architecture and state tests pass. PostgreSQL hydration remains pending. |
| AC-2 | Owner checks precede targeted operations. Profile attachment locks after upload and queues old asset cleanup in the write transaction. Deletion preserves the prior dependent-record sequence and durable cleanup intent. Consent admission and withdrawal share the owner lock. Currency and onboarding retain their eligibility and period contracts. Rollback, locking and Redis/cache assertions remain integration gates. |
| AC-3 | Flush-time conflict mapping is limited to the expected unique constraint. Failure propagates unchecked through the transaction boundary. Session issuance follows matching lookup or successful insert. Google entry to password accounts is denied. Stable identity remains blocked by AR-01. |
| AC-4 | The lock and scalar credential query preserve the hash/session-generation relationship. Rotation retains the atomic update and same-transaction challenge cleanup. New passwords use the recovery length rule. Infrastructure logging and PostgreSQL credential tests remain open. |
| AC-5 | New auth orchestration and value policies remain framework-free. Mapped User and neighboring persistence dependencies in the deletion adapter are transitional. Local architecture checks pass. Full CI and independent validation of the corrections are required. |

Java 17 reproduced **492 passing non-database tests** before corrections and **494 passing non-database tests** after corrections, including the architecture gates and Google adapter regressions. Maven compiled the integration fixtures. PostgreSQL 15 bootstrap was denied shared-memory allocation, and Docker was unavailable. PostgreSQL and Redis assertions are unverified. Whitespace and changed Java formatting checks passed.

**Disposition: Blocked.** Obtain green full CI, a decision on legacy Google identity, and a fresh independent review of the remediation revision. Human merge authorization remains pending.

### Follow-up after independent remediation review

A fresh reviewer of af01fe887337d394cb474af63ddce37a2a008217 found that well-formed JSON can still fail inside Google SDK verification before signature checking. The SDK assumes exp and iat can be unboxed and aud is a string or list. The follow-up rejects absent time claims and incorrectly shaped audience claims before verification. A regression test exercises these inputs using the real SDK, and the existing tests confirm verification is still required for otherwise valid claim shapes. The full local non-database suite now passes **495 tests** on Java 17. PostgreSQL, Redis, the site checkout blocker, and the legacy Google identity decision remain open.

### CI checkout remediation

The maintainer authorized resolving CI failures on the existing PR branch. The additional acceptance criterion is that GitHub Actions can check out the merge candidate and execute all existing gates. Authentication behavior and the standalone site repository are outside this repair.

AR-05 reproduced on head `1268df0c2e44e7f73aacdf84a2593e72439937b4`, main `60ef2d19b36535acce539f60931b80e013db280c`, and GitHub merge candidate `4ed652de3662cc95c94a73db0a5c899b6831e405`. In [CI run 47744171657](https://github.com/Jatti045/fintech-platform/actions/runs/47744171657), checkout exited 128 in the change-record, client and backend jobs during recursive credential cleanup. The same Git command failed locally. The parent repository recorded the path as a mode-160000 gitlink in commit `6c184dd` and updated it in `cca5d24`. It never declared a submodule URL. The standalone repository's local HEAD matches the gitlink and has no configured remote.

Remove the gitlink from the parent repository index and ignore `/sites/fundleaf-budget/` there to prevent accidental restaging. The standalone site's Git history and files are preserved. No workflow change, app change, schema change or checkout workaround is required. Adopting the site as a submodule would require an intentional canonical remote and access contract. Reverting the parent-repo fix would restore the malformed gitlink and the checkout failure.

The same checkout failure affected both jobs in [main run 47742439952](https://github.com/Jatti045/fintech-platform/actions/runs/47742439952). After repair, the recursive Git credential cleanup command, root ignore rule, standalone site HEAD verification, and the change-record validator from main passed locally. The exact architecture command passed 28 tests on Java 17. The Java 17 non-database suite passed 495 tests after supplying the local Mockito 5.20.0 JAR as a Surefire Java agent for restricted process self-attachment. The local PostgreSQL bootstrap was blocked by shared-memory permissions, the Docker socket was unavailable, and the client dependency install was blocked by registry DNS and an incomplete offline cache. GitHub Actions supplies the database, Redis and client verification for this repair.

[Run 47745518348](https://github.com/Jatti045/fintech-platform/actions/runs/47745518348) checked merge candidate `87e7345e8e38f046d1c7d35ff680922e1e5ad680`. All jobs passed checkout. Change record and Client verification passed, including TypeScript, lint and Jest. Backend verification executed 968 tests with 9 failures, 1 error and 5 skips. The failing assertions exposed four test fixture mismatches also present in main:

- The Redis integration fixtures used a stale recurring-payment cache namespace. Use the configured cache name for fixture writes, reads and cleanup while retaining cache hit, rollback and eviction assertions.
- The AI privacy compatibility fixture expected both endpoints enabled. Enable the flag in that test context while retaining the deployed default and approval checks.
- The profile upload concurrency fixture cast an application upload to a Spring multipart request before reaching its latch. Distinguish the two typed request instances while retaining ordering and cleanup assertions.
- The concurrent disconnect fixture invoked the Banking application API directly and expected an HTTP exception. Use the existing test translation helper while retaining one successful disconnect, one 404 and one cleanup job.

No production changes are needed for these fixture repairs. Verify the complete suite with PostgreSQL and Redis on the resulting revision. Legacy Google identity and independent review remain separate release gates.
