# Executable architecture governance and independent PR workflow

Source: maintainer's governance request. Type: infrastructure and documentation.

## Requirements

Preserve existing architecture and working code. Establish architecture checks, committed change records, PR gates, reusable implementation and independent-review procedures, and explicit human integration. Scope excludes application refactors and remote configuration.

## Acceptance criteria

- AC-1. Existing ArchUnit rules and counterexamples continue to run with backend verification.
- AC-2. PR CI validates the selected change record, exercises backend suites with isolated database/cache services, and checks TypeScript, lint and Jest.
- AC-3. Templates and instructions explain independent review, revision tracking and explicit authorization for release actions.
- AC-4. Provide three skill sources. Managed workspace denies writes under the requested discovery directory.

## Design and implementation

Reuse the existing ArchUnit test dependency and explicit legacy ratchet. Extend the existing workflow rather than running the architecture suite twice. Validate one PR-selected record against the PR diff and check substantive evidence during review. Keep skill sources in the documented fallback directory until native installation is possible.

## Verification

AC-1: 464 local Java tests passed, including 27 architecture tests. AC-2: TypeScript, lint, and 652 Jest tests passed with Watchman disabled. The change-record checker accepted a valid record and rejected missing, unchanged and template-only cases in a local harness. Workflow YAML parsed. GitHub Actions and the database-backed tests remain unverified because Docker was unavailable locally. AC-3 and AC-4: Checked templates and skill metadata. Native skill discovery is pending installation into the protected path.

## Risks, rollout and rollback

Enable the new required check names after observing a successful run. Keep human review responsible for data migration and production readiness. Reverting the workflow also requires reviewing configured check names.

## Independent review and disposition

Pending. The record and all checks must be reviewed against the final PR revision.
