# Separate domain behavior from persistence mappings

Issue or originating request: Separate Fundleaf domain entities from JPA and open a pull request.
Type: refactor

## Requirements

<!-- Record the original problem, requirements and exclusions before implementation. Append dated, authorized changes to approval or scope. Preserve the original text. -->

Separate framework-free behavior from persistence for Accounts, ledger, budgets, income, categorization, and password recovery. Preserve database and installed-client contracts. Keep provider and operational rows at persistence edges.

## Acceptance criteria

<!-- Assign IDs such as AC-1. Use observable outcomes. -->

- AC-1: Account and financial business rules can be exercised without ORM types.
- AC-2: Adapters preserve mapped storage, ownership, and transactional behavior for all affected paths.
- AC-3: Architecture checks prevent framework and ORM model dependencies in the migrated core.

## Design and implementation

<!-- For substantial changes, link evidence about current behavior and explain the proposed design, alternatives, affected components, applied workflows, architecture review level and findings, and architectural, financial, security and privacy implications. Link the ADR or issue where details already exist. -->

Accounts now delegates account behavior to a plain Java User. The mapped record applies only the fields affected by each operation, keeping versioning and credential writes on their existing paths. Password recovery and monthly income access their mapped rows through application ports. Ledger and budgeting now have framework-free sign and limit rules. Categorization already maps its matcher inputs to plain Java policy values.

This is a staged migration. Legacy ledger and budget write orchestration, categorization CRUD and replay, and shared model associations still need adapter migration. Existing provider and reconciliation persistence rows remain in place. No schema migration is required.

## Verification

<!-- Map acceptance IDs to concrete checks and results. Give tested revision, CI links, and passed, failed or unavailable checks. Record real evidence only. -->

- Java 17: 69 focused tests passed, including architecture checks, account domain and application tests, transaction service, income calculation, and categorization characterization.
- PostgreSQL and Redis integration verification is pending. The local Docker daemon was unavailable.
- The architecture baseline removes 26 net exceptions. Four retained Spring dependencies have updated constructor signatures.

## Risks, rollout and rollback

<!-- Include relevant migration, compatibility, and rollback details. For routine changes use a sentence or omit this optional section. -->

Verify password reset attempt persistence, challenge consumption, and monthly income locking against disposable PostgreSQL before integration. Revert this code-only change to roll back.

## Independent review and disposition

Pending. Opened as a draft while the remaining workflows and integration verification are outstanding.

<!-- Record reviewer, reviewed base/head, findings and dispositions, remediation revision, fresh checks and final human decision. Pending is valid before review. -->
