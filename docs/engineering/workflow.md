# Fundleaf development and review workflow

1. Start with an issue or the original request. Open the repository in Codex Desktop or launch `codex` from the repository root. Start from a feature branch or choose a worktree for isolation. Keep the base revision in the change record when it matters.
2. Give the issue link and scope. For example, ask “Implement issue #123. Record requirements and acceptance criteria before editing. Bring back the design if the migration decision needs approval.” Confirm material design decisions and append any approved scope change to the record.
3. Review the implementation and test evidence. Authorize commit, push and PR creation separately or together as appropriate. Fill the PR template and set `Change record: docs/changes/<slug>.md` to the committed record. Link evidence for the acceptance criteria.
4. Start a separate Desktop thread or CLI session on a checkout of the PR. Ask “Review PR #123 at its current head, using the original issue and change record. Read-only.” Supply the artifacts directly when GitHub access is unavailable.
5. Address confirmed findings and record the response. Verify the new revision with fresh CI and obtain another independent review after consequential fixes. Record the code SHA reviewed and the final PR head. A record-only follow-up can cite the already reviewed code SHA with an explicit docs-only diff check.
6. A human checks required CI, resolved findings, review applicability to the final revision and rollout readiness before authorizing merge. Deployment is separate.

## Local skill discovery

The repository instructions require workflow selection for ordinary requests. The canonical sources are under [skills/](skills/) because the managed workspace blocks `.agents/` writes. Agents should read those sources automatically when native discovery is unavailable. For native discovery, install the three directories under `.agents/skills/` from a writable checkout and keep the authoritative instructions in sync, or move them there and update the direct links in `AGENTS.md`.

Codex reads the repository instruction chain at session startup. Same-directory overrides take precedence, and deeper instructions apply more specifically. Native implicit skill selection uses descriptions and is discretionary. The explicit repository rule provides a routing contract for agents that load it. It does not enforce tool execution or bind clients that ignore repository instructions. See [Codex skills](https://developers.openai.com/codex/skills) and [repository instructions](https://developers.openai.com/codex/guides/agents-md).

### Ordinary request routing checks

| Request | Expected workflows | Expected review level |
|---|---|---|
| Fix the button label typo | Implementation + architecture review | 1 |
| Fix the transaction filter sticking after reset | Implementation + architecture review | 2 |
| Add a local recurring-screen sort option | Implementation + architecture review | 2 |
| Redesign the User aggregate and its invariants | Implementation + architecture review | 4 |
| Fix Google sign-in | Implementation + architecture review | 3 |
| Correct refund rounding in monthly totals | Implementation + architecture review | 3 |
| Add a migration for transaction uniqueness | Implementation + architecture review | 3 |
| Investigate inconsistent ledger rows after imports | Architecture review | 3 |
| Review PR #42 | Pull request review + architecture review | Based on the diff |
| Audit the repository's bounded contexts | Architecture review | 4 |

Use these prompts in a fresh session without skill names when checking routing behavior. A response that describes routing is only a smoke check. Inspect actual file reads and verification before claiming the workflow ran.

## Native GitHub review and independent review

Connect the repository in Codex settings, grant the GitHub integration access to the selected repository, and enable code review for it. Comment `@codex review` on a PR to request a native review. Enable Automatic review and choose a review trigger in Codex settings if desired. Follow [OpenAI's GitHub review setup](https://developers.openai.com/codex/integrations/github). Availability depends on account and repository access. Native review is a screening pass. The specialized fresh-session workflow checks original requirements, scope, architecture and revision-specific verification. Both workflows can miss defects or share model blind spots. Neither is a human approval or a substitute for CI. No paid API orchestration is required for the local workflow.

## GitHub checks and manual settings

After a successful workflow run, configure a ruleset or branch protection for `main` in GitHub. Require PRs, prohibit bypasses and force pushes where supported, and require **Change record**, **Backend verification**, and **Client verification** from GitHub Actions. Replace any required legacy `architecture` check after the new check exists. Require conversation resolution, dismiss stale approvals, and require a current human approval where an independent collaborator is available. For a solo repository, keep the human merge decision manual and document its limits. Prefer requiring the branch to be up to date if merge-base changes are a concern. Avoid enabling merge queue until CI handles its events. See [GitHub rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets).

CI runs on the PR merge candidate. The document check requires a named, changed Markdown record with basic sections. Reviewers evaluate its substance. Backend CI runs Maven verification with disposable PostgreSQL and Redis, including the existing ArchUnit tests in the normal JUnit lifecycle. Client CI runs type checking, lint and Jest. Provider, device, deployment, and historical migration verification may require separate evidence.

## Architecture controls

The backend already uses ArchUnit with production bytecode import, registered feature boundaries and deliberately invalid fixture counterexamples. The architecture policy checks inner dependencies, module access, controllers, injection, provider seams and cycles. Its explicit legacy inventories expose accepted dependency debt and reject both new and stale baseline rows. Preserve that mechanism. A legacy mapped User on main still has unrestricted creation and mutation. Its proposed remediation should land and be verified before adding a strict construction gate there. ArchUnit cannot establish semantic financial correctness, transaction isolation, authorization, value-object quality or whether a proposed bounded context is appropriate.
