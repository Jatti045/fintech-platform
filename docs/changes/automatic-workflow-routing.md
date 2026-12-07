# Automatic workflow routing

Source: maintainer's mandatory skill invocation request. Type: documentation and engineering governance.

## Requirements

Route ordinary engineering requests without a skill mention. Apply architecture assessment to all engineering tasks and scale its depth to risk. Preserve independent review and existing authorization. Scope is repository instructions, workflow documentation and skill sources.

## Acceptance criteria

- AGENTS.md requires architecture review universally, implementation for requested edits, and independent PR review for PR review requests.
- Skill instructions define four review levels, implementation checkpoints, verification and evidence reuse.
- Ordinary prompts have expected routes and a direct-read fallback exists for each workflow.

## Verification

Reviewed ten example routes against the instruction table, checked three YAML headers and fallback paths, and ran git diff --check. The managed checkout denied creation of .agents. Automatic approval review rejected the live CLI routing check because it could transmit private repository material to an external service. Live agent adherence and native discovery remain unverified.

## Independent review and disposition

Pending. No application or remote changes.
