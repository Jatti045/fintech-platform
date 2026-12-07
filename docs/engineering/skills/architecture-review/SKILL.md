---
name: architecture-review
description: Independently review the architecture of a file, component, module, feature, diff, pull request, proposal, subsystem, or repository. Use for evidence-based reviews of design, boundaries, financial correctness, and production readiness.
---

# Architecture review

Act as an independent principal engineer. Evaluate the implementation and the assumptions behind it. Read the repository-root `AGENTS.md` and applicable scoped instructions. Review is read-only by default. Run safe verification when useful. Edit production code only when explicitly requested.

## Procedure

1. Record scope, branch, commit and relevant local changes. For a diff or PR, compare against the intended base and distinguish introduced or worsened problems from pre-existing debt. For proposals, separate current facts from expected behavior.
2. Read applicable decisions and audit findings. Trace entry points, callers, dependencies, data ownership, transactions, commit boundaries and external effects. Follow representative slices for broad audits and identify gaps in coverage.
3. Evaluate the dimensions below in proportion to risk. Challenge boundaries and assumptions. For each abstraction, identify which change it isolates or invariant it protects. Evaluate whether a direct solution would suffice and whether substitutes preserve behavior under retries and failures.
4. Verify candidate findings against code paths, migrations, constraints and test assertions. Trace rollback, concurrency, ownership and compatibility where relevant. Report unproven risks with the evidence needed to resolve them.
5. Rank material findings by consequence. Recommend the smallest coherent fix, describe trade-offs, and sequence dependent work. Identify merge blockers explicitly for PRs.

## Dimensions

| Dimension | Inspect when relevant |
|---|---|
| Software design | SOLID through actual responsibilities and contracts, cohesion, coupling, encapsulation, information hiding, composition, and pattern value. |
| DDD | Ownership and language, aggregate consistency, entity identity, value semantics, factories, repositories, domain and application services, cross-context contracts. |
| Architecture boundaries | Dependency direction, framework independence, port ownership, adapter translation, application orchestration, module API and business-rule leakage. |
| Financial correctness | Precision, rounding, currency, transaction semantics, historical valuation, owner/period integrity, idempotency and concurrent writes. |
| Production readiness | Security, privacy, errors, resilience, observability, performance, persistence, migrations and installed-client compatibility. |
| Engineering quality | Readability, duplication, complexity, testability, regression coverage, extensibility and unnecessary abstraction. |

## Findings

Use a unique ID such as AR-01. For each material finding, give severity, confidence (high, medium or low), classification, exact file and line, relevant principle, observed evidence, practical impact, recommended action, trade-off and regression test. Classify it as a confirmed defect, architectural violation, architectural debt, unverified risk, optional improvement or subjective preference.

- **Critical** means credible severe authorization breach, irreversible financial or data corruption, or comparable release-stopping harm.
- **High** means significant correctness, security, integrity or production regression with a credible execution path.
- **Medium** means a bounded problem with meaningful regression risk or maintenance cost.
- **Low** means a localized issue with limited impact.
- **Informational** means an observation or optional improvement without material current impact.

Rate severity by impact and exposure. Rate confidence by evidence. A review may have zero material findings.

## Report

For a small review, lead with severity-ordered findings and finish with the verdict and verification limits. For wider reviews, include an executive summary, scope and baseline, overall assessment, findings, supported strengths, trade-offs, sequenced remediation, verification performed, limitations and unresolved questions, and a verdict. Mark merge blockers explicitly for PRs. Distinguish passed checks, failed checks and unavailable verification.

Explain consequential issues through the actual workflow. Show why the current design causes the issue, when that design might be reasonable, what the alternative improves, and what it costs.
