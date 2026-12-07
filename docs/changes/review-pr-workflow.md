# Reusable independent pull request review

Issue or originating request — Maintainer request for a reusable `review-pr` skill.
Type — Documentation and engineering workflow.

## Requirements

Start a fresh review from a GitHub PR URL, repository-relative PR number or an unambiguous current-branch PR. Recover requirements from repository and GitHub evidence. Reuse the established architecture, implementation, ECR and CI workflows. Support authorized remediation, exact-revision verification and independent re-review. Scope is engineering instructions and native skill discovery. Application changes, actual PR remediation, commits and pushes are excluded.

## Acceptance criteria

- AC-1. One review procedure serves native and ordinary-language requests without recursive dispatch.
- AC-2. The procedure establishes a current isolated baseline, independently traces requirements and tests, and reports evidence-backed findings.
- AC-3. Authorization, CI integrity, concurrent updates and reviewer independence are explicit.
- AC-4. Frontmatter, routing, ECR compatibility and representative review scenarios are verified with limitations recorded.

## Design and implementation

Applied implementation and level 2 architecture review to repository workflow boundaries. The native entry point and AGENTS.md both resolve to the existing review procedure. Existing architecture, implementation and CI rules stay authoritative. The managed checkout denied creation of `.agents`. The native entry point and the same supporting changes are available in the writable checkout.

## Verification

Parsed the native and canonical YAML frontmatter and checked the instruction links. A fresh reviewer exercised ten synthetic scenarios covering proportionate architecture depth, fixture evidence, unavailable ECR or CI, revision drift and independent re-review. The repository ECR validator passed against an existing local docs-only revision with representative PR event metadata. `git diff --check` passed. Codex CLI prompt inspection was denied by the managed environment, so live native invocation was not verified. No real PR was reviewed or modified for this change.

## Independent review and disposition

Pending independent review.

### Discovery follow-up

The three tracked project-relative symlinks resolve to canonical skill files in the repository. This change preserves the existing review procedure and adds the native `review-pr` entry point. Local link and metadata checks passed. A fresh Desktop selector check remains unverified.
