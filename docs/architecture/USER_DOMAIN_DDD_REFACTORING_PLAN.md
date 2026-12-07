# Fundleaf User domain DDD refactoring plan

## 1. Executive summary

Keep one **Accounts** bounded context with explicit internal slices for identity, credentials, profile, onboarding, and consent. Start tactical design with a narrow Account aggregate operation for changing the profile image. Keep ledger, budgets, income, and bank connections outside the aggregate. Preserve the transactions that protect credentials, consent, currency, and account deletion. Existing durable jobs are sufficient for remote cleanup. Introduce domain events when a concrete consumer needs a committed business fact.

The Google sign-in trust boundary remains a separate release decision. If currently exposed, prioritize containment and evaluate installed-client impact independently of this learning exercise.

## 2. Investigation scope and repository baseline

Reviewed local `main` at `22bd774cc6f7d0843d96d5baed9bebf6a9c1d189`; the working tree was clean before documentation. The earlier inspection showed two commits ahead of the locally recorded `origin/main`. Used the original architecture audit, independent review, remediation roadmap, and User Service follow-up under `docs/audits/fintech-api` as leads and checked them against source. Production flags, deployed SHA, legacy row counts, team ownership, and retention requirements remain unverified. Tests cited below are checked-in coverage. No tests were executed for this proposal.

Source references use **J** for `fintech-api/src/main/java/com/fintechapp/fintech_api`, **T** for the corresponding test Java root, and **M** for `fintech-api/src/main/resources/db/migration`.

## 3. Current User architecture

| Workflow | Verified execution path |
|---|---|
| Registration and password login | J/`controller/AuthController.java:42–50` → J/`service/AuthService.java:96–154`. Signup normalizes email, checks confirmation and duplicate email, hashes, and builds a User by setters. Login locks by email, checks the credential, and issues a JWT with the locked session generation. Both return an income-enriched user summary (lines 181–198). |
| Google sign-in | `AuthController.java:37–39` → `AuthService.java:54–93`. Verification uses the audience configured in J/`config/SecurityConfig.java:33–38`. The service looks up the asserted email, creates a provider-only account if absent, and issues a local JWT. |
| Session and authorization | `SecurityConfig.java:80–111` configures stateless security and public paths. J/`security/JwtAuthenticationFilter.java:79–124` authenticates the bearer and sets the principal. J/`security/JwtService.java:43–123` issues tokens and checks the committed generation. J/`repository/UserRepository.java:28–36` reads scalar session versions and atomically updates hash and versions. `UserApplicationService.java:113–124` enforces actor/owner equality on targeted User actions. |
| Read current account and manage profile | `AuthController.java:65–68` and J/`controller/UserController.java:35–84` call J/`useraccount/infrastructure/web/TransactionalUserFacade.java:35–90`, which controls transaction scope and maps application results and failures. J/`useraccount/application/UserApplicationService.java:35–80` orchestrates. J/`useraccount/adapters/persistence/JpaUserAccountAdapter.java:68–71,115–151` composes profile and income. No email or display-name edit route was found in these workflows. |
| Profile image | The controller supplies lazy multipart bytes; J/`profilepicture/application/api/ProfilePicturePolicy.java:7–25` checks declared size and type. J/`service/CloudinaryProfileImageStorage.java:40–78` uploads outside the DB transaction. J/`service/ProfilePictureStore.java:22–32` locks fresh state, updates both columns, flushes, and queues cleanup before commit. `UserApplicationService.java:60–73` attempts compensation on attachment failure. |
| Change password | `UserController.java:80–84` → facade → `UserApplicationService.java:82–110`. The use case compares the admitted and locked session versions, checks the current password and confirmation, then calls the atomic write. `JpaUserAccountAdapter.java:95–108` removes reset challenges inside the transaction. |
| Recovery | `AuthController.java:53–62` → `AuthService.java:156–170` → J/`service/PasswordRecoveryRateLimiter.java:15–75` and J/`service/PasswordRecoveryService.java:50–105`. J/`security/RecoveryClientSource.java` resolves the request source. Recovery locks the account, limits attempts, hashes codes, queues mail after commit, and commits expected wrong-code bookkeeping. Verify-only leaves a valid challenge available. Reset consumes it and revokes existing sessions. |
| Currency and onboarding | J/`currencyupdate/infrastructure/web/StandaloneCurrencyController.java:27–62` → `ChangeAccountCurrency.execute` (23–34). J/`accountsetup/infrastructure/web/AccountSetupController.java:27–58` → `CompleteAccountSetup.execute` (24–39). J/`shared/domain/CurrencyChange.java` supplies a shared decision. The adapters lock the account and check financial existence before actual changes. Setup writes a baseline and completion together; completed valid retry returns current state. |
| Income | J/`incomeprofile/infrastructure/web/MonthlyIncomeProfileController.java:26` reads, while J/`incomeupdate/infrastructure/web/MonthlyIncomeUpdateController.java:27–64` delegates to `UpdateIncomeBaseline.execute` (17–22). `JpaIncomeBaselineStore.java:25–45` and J/`service/MonthlyIncomeService.java:53` participate in account locking. Income owns its amount despite the HTTP route being under users. |
| AI consent | J/`controller/AiPrivacyController.java:11–20` → J/`service/AiPrivacyService.java:30–50`. Grant requires current disclosure; withdrawal preserves last version and updates time. J/`service/MonthlyInsightService.java:83–108,207–213` checks effective permission under owner lock and holds that lock through provider work. Empty months skip provider dispatch. This server-insights consent has a different trust boundary from Finance Buddy. |
| Account deletion | `UserApplicationService.java:41–46` checks owner. `JpaUserAccountAdapter.java:73–92` locks, enqueues bank and image cleanup, deletes classification state, transactions, budgets, recovery challenges, connections and income, then deletes the account. J/`banking/application/api/RemoveOwnerBankConnections.java:3` joins the transaction. Financial cache eviction is requested after commit. |

M/V1 defines unique email, reset token uniqueness, and owner FKs. V6 makes income unique per owner and month. V8 adds the provider, V32 permits a null password, V25 adds failed attempts and rate buckets, V26 adds session generation, V27 adds row version, V23 defaults AI permission off, and V34 grandfathers existing setup completion while defaulting new accounts to incomplete. V2 permits legacy image states. V28 and V31 allow cleanup work to outlive the account. Source evidence does not establish case-insensitive email uniqueness or a database guarantee of one current reset challenge per owner.

**Checkpoint.** Trace a password change and an image upload. Explain why one needs a single credential transaction and the other needs a short transaction around attachment.

## 4. Identified design problems

| Finding | Consequence |
|---|---|
| Federated trust boundary (audit S-01) | `AuthService.java:63–91` selects the local account by email without stable provider-subject binding or an explicit linking decision. Verifier success and authority over the selected local account are distinct. Deployed exposure is unverified. |
| Broad mutation surface | J/`model/User.java:14–92` exposes setters for correlated state, credentials and version fields. The workflow establishes consistency, while alternate Java callers can bypass it. `updatable=false` constrains mapped SQL, not assignments in memory. |
| Hidden deletion ownership | `JpaUserAccountAdapter.java:41–65,73–92,137–151` hides a cross-module process behind persistence, also mixing credentials and projections. Auth duplicates summary assembly at `AuthService.java:181–198`. |
| Creation and password drift | `AuthService.java:69–80,102–127` uses different creation inputs for email and Google. Verify duplicate-signup error translation at flush or commit. `dto/user/ChangePasswordRequest.java:6–11` uses character limits, while `PasswordRecoveryService.java:97–99` checks UTF-8 bytes. Characterize behavior before unifying policy. |
| Consent coupling and contention | `MonthlyInsightService.java:83–108,207–213` duplicates the effective-consent check and can hold the owner lock across remote latency. The lock currently establishes withdrawal ordering. |
| Image handling risks | `ProfilePicturePolicy.java:14–25` checks metadata. Actual image processing and provider limits require verification. A process failure after upload but before durable attachment or compensation can leave an orphan. |
| Authentication logging and admission | `JwtAuthenticationFilter.java:102–115` logs email twice on successful authentication. Consider removing both personal identifiers. `AuthService.java:133–153` does not invoke the recovery limiter on login. Perimeter admission controls were not verified. |
| Implicit transactional contracts | Setup/currency/income entry points and the user facade place transaction ownership differently. Several ports return handles valid only within a lock-owning transaction. Document and test the precondition before adding alternate callers. |

## 5. Strategic DDD analysis

Personal financial understanding and planning is the product domain. Financial interpretation, budgeting, and reporting are candidates for its differentiating core. Account management supports identity, ownership, and user-level configuration. Generic identity capability can still be a release-critical dependency.

A subdomain describes part of the business problem. A bounded context defines the scope of a coherent model and language. A Java package organizes implementation. `User` names an entity. These units can have different boundaries.

## 6. Proposed subdomains and bounded contexts

| Candidate | Classification and recommended owner |
|---|---|
| Account lifecycle | Supporting. Accounts owns identity in Fundleaf, lifecycle and deletion coordination. Current writers include `AuthService` and `UserApplicationService`. |
| Identity and authentication | Generic with product-specific linking. Keep an explicit Accounts identity slice around `AuthService`, JWT and provider verification. Split when independent products or teams require an independent identity model. |
| Credentials and recovery | Generic. Identity owns credential policy and the recovery challenge lifecycle. `PasswordRecoveryService` and the password use case share an account lock and credential rotation contract. |
| Profile | Supporting. Accounts owns display name and managed image reference. Cloud storage supplies an external capability. |
| Preferences | Supporting. Accounts owns the persisted base currency, while financial domains provide eligibility facts. Avoid a preferences context for this setting alone. |
| Consent and privacy | Supporting and security-sensitive. Accounts owns the server-insights decision; Insights owns enforcement at admission. Separate when multiple purposes or proof/retention obligations warrant an independent model. |
| Onboarding | Supporting application workflow. Accounts owns completion; Income owns baseline; the current use case coordinates both atomically. |

Use **account ID**, **display name** (API field `username`), **credential**, **identity binding**, **session generation**, **recovery challenge**, **managed profile image**, **account base currency**, **setup completion**, and **server-insights consent**. Finance uses **owner ID** and **income baseline**. Do not broaden “consent” to other products implicitly. A small monolith with shared ownership is the working assumption; team agreements remain unverified.

**Checkpoint.** Explain why an account can own the onboarding status while Income owns the amount entered in onboarding.

## 7. Context map and integration patterns

Arrows run from a supplier to a consumer for the labeled contract.

```mermaid
flowchart TD
  Google -->|"Verified identity evidence"| Accounts
  ImageStorage["Image storage"] -->|"Managed asset reference"| Accounts
  Finance["Ledger, Budgets and Income"] -->|"Eligibility facts and summaries"| Accounts
  Banking -->|"Owner removal capability"| Accounts
  Accounts -->|"Owner identity"| Finance
  Accounts -->|"Purpose-specific permission"| Insights
```

- **Google → Accounts.** Use an Anticorruption Layer to translate provider evidence into normalized identity evidence. Accounts controls local binding and linking. An image provider adapter likewise translates URLs and asset IDs without owning the profile.
- **Finance → Accounts.** Adopt Customer–Supplier as a target where owners can negotiate transaction, projection, and eligibility guarantees. A narrow in-process API supplies facts while preserving shared transaction coordination. Accounts supplies an owner identity in the other direction.
- **Banking → Accounts.** Keep the existing removal capability and its transaction contract. Record revocation work in the local transaction. Partnership would require evidence of reciprocal planning and co-evolution.
- **Accounts → Insights.** Prefer synchronous authoritative admission via a narrow purpose-specific contract. An Open Host Service and Published Language earn their cost when several independently evolving consumers need a stable model. A shared DTO by itself does not establish either.
- **Shared Kernel, Conformist and Separate Ways.** Consider jointly governed sharing for a small, identical currency policy. A wide JPA entity is an unsafe shared surface. Conformist can work when adopting a stable supplier model without translation; Google identity calls for translation here. Separate Ways fits independent presentation details without required collaboration, not consent enforcement or deletion.

**Checkpoint.** Name the upstream guarantee on each arrow. Explain the difference between a technical adapter and a relationship between domain owners.

## 8. Tactical DDD analysis

J/`model/User.java:14–92` is a JPA entity with UUID identity, Hibernate timestamps, dynamic updates and optimistic row versioning. Its stable identity also gives the account DDD entity semantics. An aggregate groups the state a write must protect through one root. A root may be a single entity and may have little behavior. Here the row acts as a coordination anchor, while operations and global setters provide weak enforcement of the domain boundary. The class is behavior-light, which is anemic if treated as the domain model and reasonable if treated strictly as a persistence representation. Richness means representing real rules through behavior.

| Concept | Current shape and recommendation |
|---|---|
| User and UserId | Mapped identity with UUID-backed String. Keep the ID at existing boundaries. Type it when mix-ups justify it. |
| EmailAddress | String with normalization in local auth and unique constraint. Consolidate proven normalization semantics, then consider a value. Global uniqueness still needs persistence. |
| Username | Required String and signup checks. Treat it as display name. Model a named creation rule before introducing a wrapper. |
| AuthProvider | Enum. Keep as a compatibility marker until a migration defines stable, uniquely bound provider identity. |
| PasswordHash | Nullable String in password column. Confine it to credential APIs. Any future type must redact its representation. |
| Currency | String, defaults to USD, normalized to three letters. A value can preserve the normalized shape. ISO membership is a separate proposed behavior. |
| ProfilePicture | URL and public-ID columns. Introduce a value for new managed pairs. Keep compatibility for legacy URL-only and ID-only rows. |
| UserPreferences | Scattered fields. Prefer separate ownership of each rule to a catch-all object with unrelated invariants. |
| AiProcessingConsent and ConsentVersion | Enabled flag, version and timestamp. Good candidate for a state/policy value once receipt semantics are understood. Version can remain a scalar. |
| PasswordResetToken | Independently stored challenge entity with identity, hash, expiry and attempts. Model its lifecycle without embedding it in profile/settings state. |

## 9. Aggregate boundaries

```mermaid
flowchart TD
  U["User JPA row"] -->|"Inverse mapping"| T["Transactions"]
  U -->|"Inverse mapping"| B["Budgets"]
  U -->|"Inverse mapping"| R["Reset tokens"]
  U -->|"Inverse mapping"| I["Income baselines"]
```

```mermaid
flowchart TD
  A["Account root"] --> P["Profile image value"]
  A --> S["Setup and base currency state"]
  A --> C["Consent state"]
  R["Recovery challenge"] -. "account ID" .-> A
  F["Ledger, Budget and Income records"] -. "owner ID" .-> A
```

| Association in User.java:82–92 | Design |
|---|---|
| Transactions | Ledger owns lifecycle and classification. Reference owner by ID in domain contracts. |
| Budgets | Budgeting owns period, category and budget rules. Currency eligibility needs existence facts, not collection traversal. |
| Monthly incomes | Income owns per-period baseline and uniqueness. Keep setup and baseline atomic with a transaction spanning both collaborators. |
| Password resets | The Identity slice owns the challenge entity. Expiry and attempts have independent lifecycle. Keep its own repository and account-ID link, preserving the owner lock and atomic credential transaction. |

The inverse mappings show persistence navigation and declare no cascade there. The inspected production references did not show traversal of these collections. Verify tests, serialization, reflection and JPA query usage before removing any mapping. Preserve FKs and forward associations where legacy adapters need them. A row lock shared by workflows does not make all their entities one aggregate.

**Checkpoint.** Distinguish an FK, an object reference, a transaction boundary, and an aggregate. Identify an invariant that could justify a child entity inside Account.

## 10. Invariants and responsibility assignment

| Rule | Appropriate enforcement |
|---|---|
| Valid registration fields | DTO validates wire shape, creation establishes account defaults, application hashes and normalizes under agreed semantics, database arbitrates duplicate identity races. |
| Authorized owner | Application obtains actor from authenticated context and checks the target. Define any additional write-time recheck based on the operation's threat model. |
| Managed image pair | Root changes both fields together. Preserve legacy state during hydration, keep previous ID for cleanup in the write transaction. |
| Currency change eligibility | Root applies an authorized setting. Use case checks Finance facts under a common lock; same-code no-op remains. |
| Setup completion | Use case writes initial baseline and calls a named completion transition in the same transaction. |
| Consent | Explicit grant and withdrawal methods preserve receipt semantics. A single effective-permission policy interprets the current disclosure; admission still needs synchronized authoritative state. |
| Password/session rotation | J/`repository/UserRepository.java:32–36` must preserve the atomic hash and version write; invalidate challenges within the same transaction. Ordinary saves must never restore stale credentials. Optimistic version and session generation have different contracts. |
| Recovery | Model expiry and failure attempts locally, coordinate clocks/hash/rate admission outside, preserve committed failures and atomic consumption. |
| Deletion | Application defines local purge and remote cleanup intent. Databases enforce references; workers handle external retries. |

Remove setters incrementally after migrating callers. Begin with image fields. Consent and setup are follow-ups where a domain operation conveys an existing rule. No proposal to add username or email changes without a product use case.

## 11. Domain services, application services and facades

A domain service expresses policy that does not belong to one entity. `CurrencyChange` is a useful example, while acquiring financial facts under the lock is orchestration. The account owns local transitions. `UserApplicationService` already orchestrates several use cases in plain Java. `TransactionalUserFacade` provides a Spring transaction and transport-facing boundary. Credential hashing, JWT signing, SQL, SDK calls and job delivery are infrastructure. Keep the current facade until a real dependency or reuse problem justifies change.

SEG 3102 realization maps to **command → module entry point**, **entry point → orchestrated repositories, policies and roots**, and **root → its values and internal state**. The first transition is a typed intent where useful; the third can simply call a method that owns a pair of fields. A second facade or interactor for every one-line operation adds indirection.

## 12. Factories and repositories

`AuthService.java:74–80,115–122` constructs accounts with setters. Prefer named construction for local creation and, once approved, federated enrollment. Keep hashing and uniqueness in application/persistence and generated IDs and timestamps with JPA initially. A separate factory class needs significant construction variations to justify it.

`UserRepository` is Spring Data over a row plus lock and credential operations. `UserAccounts` hides infrastructure but currently represents workflow capabilities and projections. Keep the challenge repository separate. Expose narrow application-owned ports when the calling use case needs them. Distinguish command writes and current-summary queries. Preserve lock and transaction semantics in the contract and verify real adapters.

Start with controlled behavior on the mapped model and plain Java values. A separate pure domain model becomes worthwhile if meaningful behavior cannot be kept isolated. Its adapter must reconstruct complete prior state without performing registration side effects, preserve historical data, and write only owned fields under the appropriate version or lock.

**Checkpoint.** Explain why a single static factory may be sufficient and why a fake repository cannot prove transactional substitutability.

## 13. Events and integrations

Existing mechanisms include a recovery-email after-commit callback and executor (`PasswordRecoveryService.java:64–74`), cache after-commit synchronization (`FinancialCacheInvalidator.java:55–75`), and durable leased image/Banking cleanup jobs (`ProfileImageCleanupJobs.java:30–77`, `ProfileImageCleanupWorker.java:28–55`, V28/V31). The source search found no application-event publisher or annotated listener in the inspected backend tree.

Recording a domain event expresses a transition. Publishing exposes it at an appropriate commit boundary. Handling performs a consumer-owned action. A process failure can lose an in-memory callback after commit. A database outbox can preserve a committed message, but introduces retries, idempotency and retention duties.

| Candidate | Appropriate use |
|---|---|
| UserRegistered | Defer until a welcome or lifecycle consumer exists. Account records ID and time, application publishes after commit. Choose delivery guarantees based on consequence of loss. |
| UserEmailChanged | No supported flow found. Defer until verification and account recovery effects are designed. |
| UserProfileUpdated | Direct cleanup intent already has the required reliability. A specific ProfileImageChanged event could serve a future projection; avoid spreading provider asset handles or URLs. |
| UserCurrencyChanged | Keep direct after-commit eviction. If several projections later subscribe, publish committed ID/version and required currency data only on a real change. |
| UserOnboardingCompleted | Defer pending consumer. Publish only after setup and baseline commit; replay must not recreate a baseline. |
| UserPasswordChanged and UserSessionsRevoked | Enforce synchronously. A future audit/notification fact can follow commit using minimal ID/time metadata. Do not include a password, hash, JWT or OTP. |
| AiProcessingConsentGranted and Revoked | Authoritative decision stays synchronous. A future receipt or lifecycle consumer may use purpose, disclosure, ID and time after commit. Admission never relies on delayed delivery. |
| UserAccountDeleted | Local delete and durable remote intent remain atomic. If a consumer needs a fact, define it as local deletion; remote completion is separate. |

Use plain records and an application publisher abstraction only once there is a consumer. A Spring after-commit listener can serve best-effort work. Require durable delivery only where loss violates a real guarantee. Current scoped job tables cover remote cleanup without adding a broker.

**Checkpoint.** Distinguish a fact from a retryable command. Explain what remains recoverable after a crash immediately after commit.

## 14. Use case realization examples

| Command | Preconditions and responsibility | Committed result, events and verification |
|---|---|---|
| RegisterAccount | Valid display name, canonical email, matching credentials. Application hashes, named constructor creates account, repository enforces uniqueness. | Existing response; new defaults and incomplete setup. No event. Verify alias/status, duplicate race, normalization and rollback. |
| ReplaceProfileImage | Owner matches, file eligible, provider upload succeeds, account exists when locked. Controller maps upload, use case calls provider, root changes pair. | New attachment and prior cleanup intent together. No event. Verify legacy rows, concurrent uploads, failure compensation and deleted owner. |
| ChangePassword | Actor generation and credential verified under lock; valid confirmed new credential. Use case hashes, credential store rotates. | Hash and versions update and challenges are removed atomically. No listener. Verify concurrent login/reset, stale actor and rollback. |
| ChangeAccountCurrency | Owner exists, syntax valid; actual change requires no financial state under shared lock. | Account changes and cache eviction follows commit. No event. Verify no-op, each blocking fact, and first-writer race. |
| CompleteAccountSetup | Valid settings and eligibility; completed retry idempotent. Accounts coordinates Income and completion. | Baseline and completion together. No event. Verify explicit zero, malformed retries and rollback. |
| SetInsightsConsent | Authenticated owner; grant requires current disclosure. Apply transition under lock. | Withdrawal denies subsequent admission according to the current serialization protocol. No event needed. Verify outdated disclosure and in-flight concurrency. |
| DeleteAccount | Actor matches and account can be locked. Lifecycle orchestrates module purge and records jobs. | Local deletion and durable cleanup intent together. Workers retry remotely. Verify transactional rollback, revoked access, unrelated accounts and recovery after restart. |

```mermaid
sequenceDiagram
  participant H as Controller
  participant F as Facade
  participant U as Profile use case
  participant S as Image storage
  participant R as Account write adapter
  H->>F: Replace profile image
  F->>U: Invoke outside DB transaction
  U->>S: Upload
  S-->>U: Managed reference
  U->>R: Attach and record cleanup
  Note over R: Lock account, call root, flush and enqueue in one transaction
  R-->>U: Committed profile
```

```mermaid
sequenceDiagram
  participant H as Controller
  participant F as Facade
  participant U as Password use case
  participant R as Credential store
  H->>F: Change password
  F->>U: Start transaction and dispatch
  U->>R: Read locked credential and generation
  R-->>U: Current hash and generation
  Note over U: Recheck admitted generation and verify credential
  U->>R: Rotate hash and versions, remove challenge
  Note over F: Commit before reporting success
```

```mermaid
sequenceDiagram
  participant H as Controller
  participant F as Facade
  participant U as Lifecycle use case
  participant D as Local module stores
  participant W as Cleanup worker
  H->>F: Delete account
  F->>U: Transactional command
  U->>D: Lock, record jobs and purge
  Note over F,D: Account deletion and job intent commit together
  W->>D: Claim committed job
  Note over W: Perform the remote action and retry if needed
```

## 15. Clean Architecture and package organization

```text
useraccount/
  domain/                         ProfileImage and proven account policies
  application/                    existing service and focused use cases
  application/ports/              account reads, writes, credentials and consent contracts
  application/api/                contracts actually used by neighboring modules
  adapters/persistence/           mapped-state operations and data mapping
  adapters/identity/              provider translation and credential technology
  infrastructure/web/             existing transaction facade and HTTP translation
  infrastructure/configuration/   composition
model/User.java                   transitional mapped root
controller/                       existing HTTP driving adapters
profilepicture/                   existing storage API and upload policy
```

Driving adapters depend inward on use cases. Application depends on policies and owned ports. Driven adapters also depend inward by implementing ports. The composition root wires both sides. Keep pure domain values free of JPA, Spring, HTTP and SDK dependencies. The transitional JPA class may consume a pure value.

DIP preserves application ownership of contracts. ISP helps keep profile reads separate from credential or purge operations. LSP requires substitutes to preserve semantics such as locking, failure translation and after-commit scheduling. SRP and cohesion separate concerns that change independently. OCP allows provider translation to vary without rewriting local binding policy; a registry is premature. Encapsulation and information hiding keep credentials and version internals behind operations. DDD determines ownership and vocabulary; these dependency rules protect the design in code.

## 16. Before and after

Current J/`service/ProfilePictureStore.java:26–31`:

```java
String previousPublicId = user.getProfilePicPublicId();
user.setProfilePic(url);
user.setProfilePicPublicId(publicId);
users.saveAndFlush(user);
if (!java.util.Objects.equals(previousPublicId, publicId)) cleanup.enqueue(previousPublicId);
```

Illustrative target:

```java
public record ProfileImage(String url, String assetId) {
  public ProfileImage {
    if (url == null || url.isBlank() || assetId == null || assetId.isBlank()) {
      throw new IllegalArgumentException("Managed image requires a URL and asset ID");
    }
  }
}

// Methods on the transitional mapped root
public void replaceProfileImage(ProfileImage image) {
  java.util.Objects.requireNonNull(image);
  profilePic = image.url();
  profilePicPublicId = image.assetId();
}
public void removeProfileImage() {
  profilePic = null;
  profilePicPublicId = null;
}
```

The transaction adapter still reads the old asset ID under lock, flushes, and schedules cleanup. V2 explicitly transformed legacy ID-only values. Apply strict validation only to newly attached managed references. Test rehydration, rollback and the cleanup outcome.

Other improvements follow the same test of purpose. Shared effective consent improves consistency but requires the existing dispatch-order proof. Explicit deletion collaborators improve ownership visibility but can break FK order or atomicity. A common summary query reduces duplicate income reads and mapping but must match the existing period, freshness and wire fields. Subject binding improves identity correctness but requires an approved migration and recovery path.

## 17. Alternatives and trade-offs

Keep one context with explicit slices while coordination is local. Split only when ownership, security policy or product lifecycle warrants it. Enrich the mapped model first to avoid simultaneous migration of persistence shape and behavior. A pure aggregate provides stronger source isolation later at the cost of mapping and version semantics.

Favor synchronous module calls for immediate guarantees. Keep specialized durable jobs for remote deletion. Asynchronous staged account closure would require access gating, a state machine, recovery and new user-facing semantics. Shorter Insight locks could improve contention, but need an agreed contract for work admitted before revocation and evidence that the solution preserves it.

**Checkpoint.** State the evidence that would justify moving to a pure aggregate model or adopting an outbox. Identify the extra test burden each brings.

## 18. Incremental implementation roadmap

Every phase requires explicit approval.

| Phase | Files and changes | Verification, compatibility and review gate |
|---|---|---|
| 0 · Essential baseline | Inspect `AuthService`, `SecurityConfig`, route tests and migrations. Confirm deployment with operators and run disposable PostgreSQL/Redis checks. No implementation. | Agree on Google containment where applicable. Review which conclusions are source-confirmed and which require operations evidence. |
| 1 · Recommended image transition · after local baseline | Modify `User.java`, `ProfilePictureStore.java` and affected test fixtures; consider adding `useraccount/domain/ProfileImage.java`. Replace direct image setters. No migration. | Test atomic attachment, preservation of legacy states and existing response shape, rollback cleanup and concurrency. Code revert is sufficient. Explain why applying new input validation during hydration would be unsafe. |
| 2 · Essential identity trust fix · parallel to 1 after baseline | Isolate verification and local linking in `AuthService` and persistence; possible additive subject-binding migration and adapter. Separate logging and credential policy cleanup into reviewable changes. | Validate concurrent binding and installed-client recovery. Never derive historical subject binding from email alone. Rollback must maintain safe route controls. Explain which system owns each identity claim. |
| 3 · Recommended consent and settings · after baseline | `AiPrivacyService`, `MonthlyInsightService`, `User`, currency and setup stores/use cases. Encapsulate state transitions, consolidate effective consent and keep current synchronization. No expected migration. | Run consent and currency races against PostgreSQL, verify cache timing and response parity. Revert by slice. Explain who owns admission and currency eligibility. |
| 4 · Recommended lifecycle and summary contracts · after characterization | Move orchestration hidden in `JpaUserAccountAdapter` toward explicit collaborator contracts. Compare Auth/setup/currency/facade projection logic, then consolidate as warranted. Remove inverse mappings only after dependency search. No migration expected for mapping removal. | Verify every local deletion rolls back on failure, remote intent survives, ownership remains isolated, and responses match. Revert each collaborator move individually. Explain purge versus remote cleanup. |
| 5 · Optional events or pure mapper · after concrete need | Add focused event, adapter or mapper only for a verified consumer or modeling problem. Durable schema only if current jobs cannot provide the needed guarantee. | Verify rollback, idempotency, privacy and retries or reconstitution/version behavior. Support disabling subscriber independently. Justify added abstraction against the simpler option. |

## 19. Tests and acceptance criteria

- **Profile.** T/`useraccount/application/UserApplicationServiceTest.java:36–69`, T/`integration/service/UserUpdateConcurrencyIntegrationTest.java:128–357`, and T/`service/CloudinaryProfileImageStorageTest.java` cover relevant logic and race cases. Verify legacy round trips and atomic persistence with PostgreSQL.
- **Identity and credentials.** T/`controller/AuthControllerSecurityTest.java`, T/`integration/controller/AuthControllerIntegrationTest.java`, `SessionRevocationIntegrationTest.java:126–403` and `PasswordRecoverySecurityIntegrationTest.java:71–226`. Verify duplicate registration timing, credential byte limits, binding/recovery contracts, session ordering and challenge accounting.
- **Currency, setup and privacy.** T/`integration/controller/AiPrivacyIntegrationTest.java:64–144`, `AccountSetupIntegrationTest.java:63–380`, `StandaloneCurrencyIntegrationTest.java:37–159`, and T/`integration/service/CurrencyFinancialStateIntegrationTest.java:117–250`. Acceptance includes equivalent ordering using real PostgreSQL and observed cache outcomes where applicable.
- **Deletion and boundaries.** T/`integration/controller/UserControllerIntegrationTest.java` and the cleanup/concurrency suite. Inject local collaborator failure, verify no partial purge, and prove that remote jobs remain claimable after account deletion. Check architecture rules in T/`architecture/ArchitecturePolicyTest.java` when applying a new boundary.

Production readiness also requires deployment flags, migration compatibility, installed-client checks and the independent identity release decision.

## 20. Learning checkpoints

For each phase, explain the business responsibility, the transaction that enforces correctness, and the source dependency direction. Identify a failure that unit tests can cover and a race that needs real persistence. Review each new abstraction against the rule it protects. After verification, compare the test evidence with the prediction made during design.

## 21. Open questions and approval decisions

1. Is Google sign-in exposed, and how will existing users safely establish stable bindings?
2. Approve the profile-image transition while supporting legacy one-column states. Decide separately whether content validation or orphan reconciliation warrants new work.
3. Confirm what the persisted currency means and which monetary state depends on it.
4. Define the promised behavior of already-admitted AI requests during consent withdrawal and any receipt history obligations.
5. Confirm local deletion scope, remote retention and completion requirements, and whether any independent event consumer exists.
6. Confirm team ownership and when tightened module rules should become enforceable.

## 22. Final recommendations

Approve one Accounts context and the small Account model as working boundaries. When authorized, start with the behavior-preserving profile-image transition. Handle federation independently as release-critical work. Retain existing atomic credentials, consent enforcement, financial locking, and durable cleanup while making ownership and contracts explicit.

## Implementation status

The recommended local account refactors are implemented in the working tree. The analysis above describes the original baseline.

| Phase | Result |
|---|---|
| 0 | The Java 17 non-database suite and architecture gates passed. Disposable PostgreSQL initialization was denied shared-memory access, and the local Docker daemon was unavailable. PostgreSQL/Redis behavior, deployment settings, and installed-client compatibility remain release verification items. |
| 1 | The mapped Account root owns managed image replacement and removal. The attachment transaction still locks, flushes, and records cleanup of the previous asset. Legacy single-column image states remain readable and removable. |
| 2 | Local password registration has named construction. Successful bearer authentication no longer logs email. Google binding and credential-policy convergence remain open pending legacy-account policy and compatibility verification. The existing sign-in behavior is unchanged. |
| 3 | Named operations encapsulate currency, setup completion and AI consent. Insights admission and the privacy response use the same effective-consent operation. Existing owner locks and cache scheduling remain in place. |
| 4 | Account deletion explicitly sequences cleanup intent, related-data purge, and account removal inside the caller's transaction. Login, registration and current-user reads share account summary composition. Setup and currency retain their workflow-specific summary assembly. Unused inverse-only ORM collections were removed, with no database migration. |
| 5 | Existing durable cleanup mechanisms continue to own delivery. Domain events and a separate pure aggregate mapper remain conditional on a concrete consumer or modeling need. |

Run the profile, account deletion, setup, currency, consent, session, and recovery integration suites against disposable PostgreSQL and Redis before release. The profile tests exercise URL-only and ID-only legacy rows. The deletion rollback test checks that a rollback restores the account and discards the queued image cleanup.
