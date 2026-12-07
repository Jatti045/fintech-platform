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
