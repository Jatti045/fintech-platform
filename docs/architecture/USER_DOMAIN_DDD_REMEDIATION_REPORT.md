# User domain DDD remediation

## 1. Executive summary

The authentication façade now delegates registration and sign-in policy to a framework-free Accounts application service. Signup flushes inside the transaction and translates the specific duplicate-email constraint. Google sign-in validates its required claims, denies access to password accounts, and returns a retryable conflict if registration loses an insert race. Credential reads are limited to authentication adapters. Account operations enforce canonical currency syntax, current insight consent, and a consistent limit for new passwords.

**Release blocker.** Existing Google-only accounts still resolve by exact provider email. The database contains no verified historical subject bindings. Maintaining access for those users requires an enrollment and recovery decision before enforcing subject binding. The changes reduce exposure and do not close audit finding S-01.

## 2. Repository baseline

- Branch `main`, committed base `22bd774cc6f7d0843d96d5baed9bebf6a9c1d189`, two commits ahead of the locally recorded `origin/main`.
- The working tree already held the prior Accounts DDD and encapsulation increments. These included the relocated `AuthService`, controlled User factories, dedicated `JpaAccountDeletion`, and profile image cleanup. This review used that working tree, so the historical audit's class locations and line numbers are approximate.
- No migrations, dependencies, commits, pushes or deployments were made in this increment. No deployed Google audience, perimeter rate limits, account data or installed-client telemetry was accessed.

Source paths in this report are relative to `fintech-api/src/main/java/com/fintechapp/fintech_api` unless noted. Test class names refer to `fintech-api/src/test/java`. Migration names refer to `fintech-api/src/main/resources/db/migration`.

## 3. Investigation scope

The review traced `AuthController` through password signup, login, verified Google sign-in, recovery and account summaries. It also inspected `SecurityConfig`, `JwtService`, `JwtAuthenticationFilter`, the atomic credential query and session tests. `UserController` and `TransactionalUserFacade` expose profile, password and deletion workflows. `ProfilePictureStore`, the Cloudinary adapter and cleanup jobs establish the external asset boundary. `CompleteAccountSetup`, `ChangeAccountCurrency` and their stores coordinate Accounts with Income and financial data. `AiPrivacyService` and `MonthlyInsightService` own server-insight consent and its admission protocol. Finance Buddy's separate preference is outside that grant.

Reviewed the [previous DDD plan](USER_DOMAIN_DDD_REFACTORING_PLAN.md), [architecture audit](../audits/fintech-api/ARCHITECTURE_AUDIT.md), [independent review](../audits/fintech-api/INDEPENDENT_ARCHITECTURE_REVIEW.md), [target architecture](../audits/fintech-api/TARGET_ARCHITECTURE.md), and the underlying application, test and schema code. Product and deployment behavior is described as unverified wherever source alone cannot establish it.

## 4. Findings validation register

| Finding | Classification and evidence | Decision, alternative and verification |
|---|---|---|
| 1. JPA in the domain entity | **Partially confirmed.** `model/User.java:17–82` combines business state and private-field JPA mapping. `UserRepository`, JWT session checks, finance owner locks and foreign-key associations depend on it. | Keep the mapped aggregate as a documented transition. Introduce pure policies where they eliminate actual duplication. A second User mapping would add rehydration, version, and partial legacy state concerns before it improves these use cases. ArchUnit protects pure packages. H2 verifies the mapped User still hydrates. |
| 2. Image decomposes into primitives | **Partially confirmed.** `User.replaceProfileImage` decomposes a validated pair. `ProfilePictureStore.update` reads the old ID and queues cleanup under lock. V2 and existing integration cases document single-column historical rows. | Keep the existing `ProfileImage` value at the write boundary. A strict embedded pair would reject valid legacy shapes. Preserve hydration and cleanup. Existing unit and image concurrency tests cover the contract at their respective layers. |
| 3. Primitive domain values | **Partially confirmed.** Local email normalization and currency syntax were spread across callers. ID is already an opaque generated key and consent receipt dates already use `Instant`. | Add `useraccount/domain/EmailAddress` and `shared/domain/CurrencyCode`. Keep hash storage private and reuse the hash port. Display name, account ID and disclosure version wrappers bring little benefit with current usage. Domain and application tests cover canonical email, accepted unknown currency codes and invalid input. |
| 4. Email policy outside model | **Confirmed for local authentication.** The prior `AuthService.normalizeEmail` grouped signup/login/recovery. The factory accepted noncanonical email and V1 compares the stored value exactly. `SignupRequest` applies request-level `@Email`. | `EmailAddress` owns trim plus locale-independent lowercasing. Local signup, login and both recovery calls use it, and `User.registerWithPassword` uses it independently. Keep syntax validation at the request boundary and uniqueness at the database. No historical rewrite or case-insensitive index. |
| 5. Local invariants bypassable | **Confirmed.** `User.changeBaseCurrency` formerly checked null only. Grant could record any non-null version. Setup eligibility is cross-aggregate in `CompleteAccountSetup`, with finance lookups in the adapter. | `User` now applies canonical currency syntax and accepts only the current consent version. Account locks and eligibility stay in the use cases. `AccountStateTest` checks rejection without state mutation. |
| 6. Consent requires a composed value object | **Not justified.** `User` already controls transitions and permits checks. V23 stores nullable historical receipt state, and `AiPrivacyService` preserves the last granted version when withdrawing. | Add the shared disclosure policy and an authoritative parameterless `User.permitsInsights`. A second object or JPA embeddable would duplicate mapping with no other receipt consumer. Historical state remains readable. Test old receipt denial and grant/withdraw transitions. |
| 7. AuthService has multiple reasons to change | **Confirmed.** The prior façade verified Google tokens, selected accounts, hashed passwords, wrote JPA entities, minted JWTs, and formatted HTTP results. | Move cohesive registration and session orchestration to `AccountAuthentication`, keep recovery in the existing recovery service, and keep the web façade as translator and transaction entry. Avoid one class for each route. Focused application tests verify the new collaboration. |
| 8. HTTP coupled to use cases | **Confirmed for signup and sign-in orchestration.** The original service threw `ResponseStatusException` at decision points. Recovery still uses its existing transaction and public rejection contract. | `AccountAuthentication.Rejected` carries an application failure, mapped in `AuthService.execute`. Keep recovery's transaction-specific failure handling rather than relocating it in this increment. Web and application tests cover their respective boundaries. |
| 9. Dependency inversion incomplete | **Confirmed.** Previously the web service owned both infrastructure calls and application decisions. Constructor injection did not keep JPA, JWT or Google classes out of those decisions. | The use case owns `AuthenticationAccounts` and `SessionTokenIssuer` and reuses `UserPasswordHashes`. `GoogleIdentityVerifier` maps SDK evidence into application data. Keep the concrete verifier at the façade because the use case does not need to invoke Google. Check package direction with ArchUnit. |
| 10. Persistence separation | **Confirmed for authentication.** Prior auth depended on `JpaRepository<User,String>` and a summary adapter. Profile writes, removal, and local account deletion already had their own boundaries. | `JpaAuthenticationAccounts` implements the use-case port and enforces a mandatory caller transaction. Keep repository-managed locks, account versions and summary composition. Avoid a generic domain `save` abstraction that loses lock and conflict semantics. |
| 11. Interface segregation and substitutability | **Partially confirmed.** Auth needed lookup, creation, and session inputs and did not need the full Spring Data API. Local profile, credential rotation and removal already expose smaller contracts. | The new auth contract carries only the capabilities used by the three closely related auth operations. `UserAccounts` still groups current-profile reads and change-password capabilities for its single application consumer. Split further when a client needs only one capability. A mock verifies call order, while transaction and isolation semantics require PostgreSQL. |
| 12. Contracts are implicit | **Confirmed.** The setup root transition just flips the flag. The application stores baseline income before calling it inside the same transaction. Other responsibilities were documented inconsistently. | Document command contracts below and in the authentication port. Add tests for validation, lock-before-credential-read, no session on conflict, scoped constraint translation, and a PostgreSQL signup race. Existing transactional tests remain unchanged in purpose. |
| 13. Domain events | **Not justified.** `UserApplicationService.deleteAccount` explicitly orders durable cleanup and local removal. `FinancialCacheInvalidator` and recovery mail already schedule post-commit work. No independent domain event consumer was found for this increment. | Keep direct local calls and existing durable jobs. An event would add a delivery contract without a demonstrated need. |
| 14. Google identity binding | **Confirmed, partially mitigated.** The original workflow selected any local row by Google email. `SecurityConfig.googleIdTokenVerifier` configures audience and the SDK validates signed token claims. `GoogleIdentityVerifier` now also checks verified email and subject. | Google cannot enter a password account. Existing Google-only accounts still use legacy exact-email resolution. Full binding needs proof of ownership, stable-subject uniqueness, and recovery for old accounts. No subject has been inferred or backfilled. Tests verify approved and rejected paths with synthetic token evidence. Production configuration and legacy account counts are unknown. |
| 15. Password hash exposure | **Confirmed.** A generated `User.getPassword()` gave unrelated Java callers and default bean serialization access to the hash. Only sign-in and password rotation needed it. | Suppress that getter, keep JPA field access, and read through `UserRepository.findPasswordHashById` in two credential adapters under the account lock. The hash field and credential SQL remain unchanged. ArchUnit/reflection and Hibernate serialization smoke checks verify the boundary. |
| 16. Concurrent password signup | **Confirmed.** Spring Data `save` can defer INSERT to flush or transaction commit. V1 already defines a unique email constraint. | `JpaAuthenticationAccounts.insert` calls `saveAndFlush` and translates SQLSTATE 23505 only for `users_email_key`. Existing duplicate response stays 400. All unrelated integrity errors propagate. Adapter unit tests verify classification. The real concurrent signup test could not initialize PostgreSQL. |
| 17. Concurrent Google registration | **Confirmed.** A locking query cannot lock a matching row that does not exist. Both creators could reach the unique constraint. | The same insert handles the race. A failed Google insert rolls back and sends 409 without issuing a token or reading the competing row. Retrying inside the failed transaction would violate transaction semantics. Tests verify failed creation cannot issue a session. Subject-level concurrency is deferred with subject binding. |
| 18. Missing Google profile data | **Partially confirmed.** The existing factory already rejected a missing name as bad input, but the SDK mapping accepted arbitrary values via string conversion, and required identity claims were not explicit. | Require signed evidence with a nonblank subject and verified nonblank email. Require a nonblank string name only during first creation. Existing Google profile fields are retained on login. Unit tests cover invalid claims and missing name on new versus returning account. |
| 19. Inconsistent Google email normalization | **Confirmed, remaining migration deferred.** Password flows use the local canonical key. Existing Google accounts were written with raw provider email. | Leave Google exact lookup during the compatibility period. A case-folded fallback could select a different historical row without a trusted subject link. Verify collisions on a production-like dataset before any cleanup and migrate by verified subject. |
| 20. Consent disclosure validation | **Partially confirmed.** HTTP updates already rejected stale grants, but root callers could pass arbitrary non-null versions, and callers supplied the comparison version themselves. | `InsightsDisclosure` supplies one current version. Root grant checks it before mutation and `permitsInsights()` applies it directly. `AiPrivacyService` uses the same version and retains the public response. Legacy stale consent remains ineffective. |
| 21. Earlier concerns | **Mixed.** See the detailed dispositions below. | Apply the policy and privacy fixes. Preserve established concurrency and cleanup boundaries while outstanding operational requirements are resolved. |

### Finding 21 dispositions

| Concern | Status and evidence |
|---|---|
| Password validation | **Confirmed and fixed.** Recovery had a BCrypt 72 UTF-8 byte check, while signup and profile changes relied on DTO character limits. `NewPasswordPolicy` is called by `AccountAuthentication.register`, `UserApplicationService.changePassword` and `PasswordRecoveryService.verify`. The limit applies to new credentials. Existing login verification policy remains compatible. |
| Authentication logging | **Partially confirmed and improved.** Successful bearer auth already dropped direct email logging. The previous `GlobalExceptionHandler` logged full binding/parser exceptions and `JwtAuthenticationFilter` logged token exception causes. They now log status and safe classification. A Logback test asserts exception text and causes stay out of request failure logs. Database and infrastructure logs are a separate operational review. |
| Login rate limiting | **Deferred on admission policy.** `PasswordRecoveryRateLimiter` already limits recovery with PostgreSQL buckets. No password-login gate appears in `AuthController` or the use case. Production gateway controls and acceptable account/shared-network throttling behavior are unknown. |
| Long consent locks | **Confirmed trade-off.** `MonthlyInsightService.generateForAuthenticatedUser` holds the owner lock while admitting and sending work. `AiPrivacyIntegrationTest` characterizes blocking withdrawal. Keep that contract until an explicit in-flight dispatch rule can be verified. |
| Image orphans | **Confirmed failure window.** `UserApplicationService.uploadProfilePicture` compensates on a failed attachment, but a crash after upload and before durable intent can strand an asset. Existing cleanup handles recorded assets. Defer reconciling provider state until idempotency and retention requirements are known. |
| Hidden account deletion orchestration | **Already resolved at command level.** `UserApplicationService.deleteAccount` calls `AccountDeletion` to lock, queue external cleanup, purge related data, then remove the row. `JpaAccountDeletion` still implements the legacy child-delete order. Preserve that atomic adapter while establishing modifiable neighboring ownership contracts. |
| Duplicated account summary | **Partially resolved by the preceding increment.** Auth and current-user use `AccountSummaryReader`; their web paths share `UserSummaryMapper`. Setup and currency projections have explicit period and adapter boundaries. No new cross-feature dependencies added to collapse similar mapping. |
| Implicit transactions | **Partially confirmed and narrowed.** New authentication repository uses mandatory propagation and documents the lock and rollback contract. Currency, profile, recovery, deletion and consent retain their existing boundaries and are described below. |

## 5. Original architecture

`AuthController → AuthService → UserRepository, PasswordEncoder, GoogleIdTokenVerifier, JwtService` put transport, policy and driven dependencies at one entry. The main Accounts façade was already separate. Acting on the findings meant first separating distinct reasons for change, then retaining compatibility at the existing entry points.

## 6. Implemented architecture

```mermaid
flowchart TD
  C["Auth controller"] --> F["AuthService façade"]
  F --> G["Google claims adapter"]
  F --> U["AccountAuthentication"]
  U --> P["Accounts and session ports"]
  J["JPA and JWT adapters"] -.-> P
  F --> R["Recovery and rate limits"]
```

The additions are `AccountAuthentication`, `AuthenticationAccounts`, `SessionTokenIssuer`, the Google and JPA adapters, and the three narrow policies/types. `UserAccountConfiguration` assembles the service. Existing API endpoints and normal response DTOs stay at the façade.

## 7. Strategic DDD alignment

Accounts owns local account identity, authorization prerequisites, credential lifecycle, profile references, account settings and consent state. Google supplies verified identity evidence. The Accounts use case decides what local access a token can request. Finance supplies facts for currency eligibility, owns its transactions/budgets/income, and remains coordinated with Accounts at the existing transaction boundaries.

## 8. Tactical DDD improvements

The root validates each newly written currency and consent transition, while the application checks rules that need external facts. Local email identity and currency syntax have different equality and normalization policies, so they are separate values. Password rules depend on the supported credential policy and are validated for new passwords before hashing, independent of retrieval of a stored hash.

## 9. Domain model and aggregate boundaries

```mermaid
classDiagram
  class User {
    registerWithPassword()
    registerWithGoogle()
    replaceProfileImage()
    changeBaseCurrency()
    grantInsightsConsent()
    permitsInsights()
  }
  User ..> EmailAddress
  User ..> ProfileImage
  User ..> CurrencyCode
  User ..> InsightsDisclosure
```

`User` maintains identity and owns these transitions. Profile image cleanup is a coordinated external side effect, with its own durable job. Income setup and financial eligibility require more than a local flag. Neither belongs inside a User getter or ORM association.

## 10. Value objects and domain invariants

| Concept | Rule and owner |
|---|---|
| Local password email | Trim and lower-case using the root locale. The web path validates address syntax; PostgreSQL grants uniqueness. Federated evidence remains separate pending migration. |
| Account base currency | Canonical three uppercase letters. Standalone currency changes continue accepting syntactically valid unknown codes; setup applies its existing ISO-membership and financial checks. Hibernate field access retains historical records. |
| Managed image | Both URL and asset ID must be present for a new managed image. A legacy row may contain only one. |
| Insights consent | New grants require the current disclosure. Denial is effective on revocation or a stale receipt, while withdrawal retains the version for historical receipt semantics. |
| New local password | Six or more Java string characters and no more than 72 UTF-8 bytes, in line with the prior recovery rule. Confirmation and proof of current credential or challenge belong to use cases. |
| Generated state | Account ID, row version and timestamps remain persistence-managed. The credential update changes hash and session generation atomically. |

## 11. Factories and controlled creation

`User.registerWithPassword` and `User.registerWithGoogle` still establish provider-specific state. The password factory canonicalizes its own email input independently of the application caller. The Google factory preserves the verified provider email supplied by the current flow. Existing rows are hydrated directly by Hibernate. Hibernate never calls a registration factory to reconstruct state.

## 12. Application services and use case realization

| Command | Preconditions and failure | Successful outcome and boundary |
|---|---|---|
| Register | Valid payload, matching passwords, canonical email and compatible byte length. Duplicate account returns the existing 400. | Store flushes inside the façade transaction. Commit account and generate the existing summary. |
| Authenticate | Valid local credential or verified Google evidence with applicable account eligibility. A duplicate Google insert returns 409 and rolls back. | Issue JWT using the same locked session generation. Projection and response translate through the façade. |
| Recover password | Eligible local user, valid unexpired challenge, existing attempt/source limits, matching new credential. | Attempt updates and credential reset retain their established commit rules. Reset invalidates sessions and removes challenges. |
| Replace image | Actor owns account, allowed upload, asset creation succeeds. | Lock and attach, flush and queue prior cleanup. Attachment failure schedules unattached cleanup when possible. |
| Change password | Current session and current password, valid confirmed new password. | Hold row lock, validate generation, atomically rotate credential and generation, delete reset challenge. |
| Change base currency | Owner exists and is locked. A real change requires no financial rows. | Persist canonical currency and schedule after-commit invalidation for an actual change. |
| Complete setup | Authenticated incomplete account, valid setup inputs and currency eligibility. | Completion and baseline income persist in the same local transaction. Completed retries return current state. |
| Grant or withdraw | Actor owns account. Grant additionally requires current disclosure. | Locked mutation changes the authoritative decision. Provider admission checks that state before dispatch. |
| Delete | Authenticated actor matches target and target can be locked. | Local purge and durable cleanup intents commit together. Remote removal is retried separately. |

## 13. Repository and persistence architecture

The existing Spring Data repository is a data access interface for the mapped record. `AuthenticationAccounts` provides an application-owned contract with explicit lock, transaction and failure rules. Its credential read occurs after the lock, introducing a scalar query in exchange for removing the hash getter. The adapter flushes before classifying an insert failure by constraint. The credential UPDATE, FK relationships, timestamps and optimistic-lock mapping retain their existing mechanisms.

## 14. Clean Architecture and dependency direction

The façade depends on application and adapters. The application uses framework-free ports and values. Concrete JPA and JWT integration sits outward and composition supplies those implementations. The existing ArchUnit policy enforces core dependency checks. Its narrowly expanded JDK allowlist permits `Charset` and `StandardCharsets` for UTF-8 size validation and removes obsolete legacy exceptions. The mapped root remains grandfathered and can depend inward on domain rules.

## 15. Ports, adapters, and integration patterns

The Google verifier is an anticorruption boundary. A successful SDK validation yields application-shaped proof containing subject, email and optional display name. Local linking is a separate decision. A plain session issuer port isolates JWT encoding. The existing summary adapter and password-hash port are reused. Recovery stays with its existing orchestration and dependencies while recovery transaction and failure semantics remain intact.

## 16. Domain events assessment

The existing synchronous commands enforce account access, consent and deletion constraints immediately. Image and bank cleanup are already durable external delivery mechanisms. Cache and recovery-email callbacks already have after-commit handling. Keep those mechanisms until a new consumer has a concrete reliability or decoupling requirement.

## 17. Security and correctness remediation

- Deny Google access to password accounts and reject incomplete or unverified Google evidence. A losing registration never reaches JWT issuance.
- Recognize only duplicate email at flush and let the transaction roll back. Do not generalize integrity violations into duplicates.
- Remove password-hash bean access and log only safe status/type classifications at the web error boundary. Credential SQL stays atomic.
- Enforce BCrypt creation limits consistently and enforce current consent at the root, with existing admission ordering.

Security information reviewed against [Google server-side verification guidance](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token), [Spring Data JPA saveAndFlush](https://docs.spring.io/spring-data/jpa/docs/current/api/org/springframework/data/jpa/repository/JpaRepository.html) and [PostgreSQL concurrency guidance](https://www.postgresql.org/files/developer/concurrency.pdf). Deployed configuration and behavior were not verified.

## 18. Before-and-after code examples

The former signup handler put the catch around a deferred persistence operation.

```java
try {
  userRepository.save(user);
} catch (DataIntegrityViolationException ex) {
  throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "User already exists.");
}
```

The current adapter observes the fault inside the command and preserves unknown failures.

```java
try {
  return account(users.saveAndFlush(user));
} catch (DataIntegrityViolationException failure) {
  for (Throwable cause = failure.getCause(); cause != null; cause = cause.getCause()) {
    if (cause instanceof ConstraintViolationException violation
        && "23505".equals(violation.getSQLState())
        && "users_email_key".equals(violation.getConstraintName())) {
      throw new DuplicateEmail();
    }
  }
  throw failure;
}
```

The root now validates the local currency assignment before changing state.

```java
// Before
this.currency = Objects.requireNonNull(currency);

// After
this.currency = new CurrencyCode(currency).value();
```

## 19. Architectural alternatives and trade-offs

- **Pure User plus mapper.** Useful when there is independent domain ownership and mapping logic that can preserve all historical states and locking rules. This increment does not need a duplicated account representation.
- **Insert and classify versus broad catch or application-only check.** A preflight serves the normal path, the database arbitrates the race, and specific translation preserves diagnostics for unrelated conflicts. The name `users_email_key` follows the V1 PostgreSQL schema and needs confirmation on any divergent deployment.
- **Credential scalar versus public getter.** The extra query is limited to credential paths. Both callers first lock the account. If profiling shows measurable overhead, consider a lock-and-project implementation tested against the target dialect.
- **Dedicated recovery ports and broader ISP.** Recovery has well-defined persisted attempt and commit semantics. It can be extracted when a boundary test protects its failed-attempt behavior. Avoid unrelated new interfaces at this stage.

## 20. Test results and verification evidence

- **492 tests passed** with a clean Java 17 build. The run included unit tests, ArchUnit, MVC security tests, adapter tests, new authentication and claim rejections, invariant tests, and the error-log privacy check. Integration packages and the database-backed application context smoke test were excluded from this run.
- A temporary **Hibernate 7.2 / H2 smoke test** used the actual User mapping. It persisted and hydrated both account types, verified the scalar hash lookup, performed a versioned profile update, kept password and session generation, and confirmed ordinary JSON lacks the hash. H2 does not verify PostgreSQL constraint naming, locking or SQL semantics.
- **134 integration cases were attempted** across `UserPersistenceIntegrationTest`, `AuthControllerIntegrationTest`, `AuthRegistrationConcurrencyIntegrationTest`, `PasswordRecoverySecurityIntegrationTest`, `SessionRevocationIntegrationTest`, `UserControllerIntegrationTest`, `AccountSetupIntegrationTest`, `StandaloneCurrencyIntegrationTest`, `CurrencyFinancialStateIntegrationTest`, `AiPrivacyIntegrationTest`, `UserUpdateConcurrencyIntegrationTest` and `FinancialCacheIntegrationTest`. PostgreSQL initialization was denied shared memory and Docker was unavailable. All failed at database setup before exercising their assertions. PostgreSQL, Redis, and installed-client behavior remain unverified.
- Final Java formatting and `git diff --check` were checked in the working tree.

## 21. Deferred or rejected findings

**Deferred** complete Google subject binding and case-normalization migration, application login throttling policy, orphan reconciliation, and a shorter consent lock protocol. The blockers are legacy ownership proof, operational deployment evidence, and explicit delivery or ordering requirements.

**Rejected for this increment** a parallel mapped/domain User pair, a receipt embeddable, mechanical wrappers for every primitive, new event infrastructure, and a second façade for each authentication route. Each would add code or weaken a currently understood transaction and compatibility boundary without a demonstrated additional benefit.

## 22. Remaining risks and technical debt

Legacy Google-only sign-in by email remains release-sensitive. The subject from the token is verified for presence but no local mapping is stored. Production deployment could also differ from the checked-in connector configuration or database constraint names. Database-side exception details and provider retention policies require separate operational verification. User remains a mapped aggregate with still-relevant legacy uses by finance and authentication infrastructure.

## 23. SEG 3102 learning checkpoints

1. Trace a signup from the controller to the port. Identify the component that chooses the public error and the component that distinguishes a unique collision.
2. Explain why a row lock protects an existing account but cannot serialize two first-time inserts. Identify the constraint that arbitrates those inserts.
3. Explain why a provider's verified identity claims are evidence while access to a Fundleaf account is a local authorization decision.
4. Compare the root's local currency syntax check with the application's remaining financial eligibility rule. Only one can be performed without consulting financial state.
5. Trace a new module dependency in both the runtime call direction and the source dependency direction. Explain which tests prove each.

## 24. Final recommendations

Review the Google legacy recovery policy and specify a rollout keyed on verified provider subject before considering the identity finding closed. Run the database-backed workflow and concurrency suite on disposable PostgreSQL and Redis to validate the changes as a release candidate. Keep the Accounts aggregate and integration contracts focused on rules that actual workflows require.
