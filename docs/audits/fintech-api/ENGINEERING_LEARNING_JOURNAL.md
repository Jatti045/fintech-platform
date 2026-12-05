# Engineering learning journal

## Starting checkpoint

- Completed tasks: none.
- Active task: L01, a read-only investigation of S-01. The checkout and independent review agree on the ownership of each step in Google sign-in: an external token verifier and a separate local account selection step. James's trace is pending.
- Concepts studied together: none assessed. First topics are federated identity, trust boundaries, local account enrollment and behavioral contracts.
- Decisions: use the merged banking implementation baseline, prioritize the critical identity investigation, then use smaller independent tasks to build implementation and review habits.
- Mistakes identified in James's work: none reviewed.
- Important lessons: record after investigation and design review.
- Areas of weak understanding: unassessed. Establish through the L01 explanation.
- Skills demonstrated independently: none assessed in this mentorship.
- Topics for further practice: distinguishing source confidence from production exposure and defining testable authorization contracts.
- Verification: checked the current source and compared Git baselines. No live endpoint, production identity, or integration test was exercised in this session.

For each completed task record evidence, concepts, design alternatives and decision, feedback and corrections, independent work demonstrated, tests and release limitations, and one transferable lesson. Repeated evidence across different tasks is needed before assessing mastery.

## L01 investigation feedback

James traced the public controller through AuthService to local session issuance and independently noticed the service's persistence coupling. He correctly described creation on a missing email and session issuance on a matching email. The reasoning still needs to separate a verified Google identity from proof that it is entitled to a particular local account. The current service uses the same email lookup for existing password and Google accounts. The proposed regression described mocks as a technique but left the behavior and assertions unspecified. Next checkpoint is a local session precondition, a Google-only compatibility risk, and one precise Given/When/Then scenario. Investigation remains in review.

## Refactoring mentorship checkpoint

James chose to move from L01 to a hands-on architecture exercise. L01 is paused without approval. S-01 remains an open release concern. The active exercise is L16a, transaction listing. Source inspection confirmed that the controller delegates to TransactionService, which constructs a Spring Data query and calls the repository. James will trace and propose the boundary. Implementation, review and verification are pending.
