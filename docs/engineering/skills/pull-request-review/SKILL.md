---
name: pull-request-review
description: Apply whenever a Fundleaf pull request is reviewed or independently verified. Work from the issue, change record, complete diff, current source and CI in a fresh session.
---

# Independent pull request review

Start in a fresh session without the implementation conversation. Read the original issue or originating request, change record, PR description and full diff, repository instructions, relevant decisions, checked-out source and actual CI results. Record base SHA, head SHA and checked CI revision. Preserve read-only review by default. Flag unavailable or mismatched evidence.

Evaluate each acceptance criterion and any authorized scope amendment. Trace changed code and relevant callers across failure, concurrency, authorization, privacy, financial, persistence and compatibility paths. Examine meaningful test assertions and negative cases. Challenge unnecessary complexity and confirm documentation against the source. Apply the architecture-review workflow at the PR’s risk level and use its evidence format and severity rules. Use one review of the diff, covering architecture as part of independent verification. Treat the implementer's summary as a claim to verify.

Report findings with severity, confidence, practical impact, file/line evidence, recommended correction and regression test. Distinguish pre-existing debt from introduced problems and state merge blockers. Record one disposition:

- **Ready for human approval** means evidence supports the reviewed revision and no blocker remains.
- **Changes required** means an in-scope issue must be corrected.
- **Blocked** means a decision, prerequisite or necessary evidence is missing.

If remediation is explicitly authorized, limit fixes to confirmed issues in scope. Record findings, fixes and revised tests in the change record. Rerun applicable verification and identify original and remediated SHAs separately. Verify the final revision and obtain a fresh independent review after consequential fixes. A reviewer who edits code cannot independently approve those edits. Obtain authorization before posting findings or mutating the PR. Human authorization is required to merge.
