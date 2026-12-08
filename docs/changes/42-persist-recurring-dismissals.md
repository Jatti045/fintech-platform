# Prevent lost recurring-bill dismissals

Issue or originating request: #42
Type: fix

## Requirements

Prevent overlapping dismissals and delayed hydration from losing keys. Prevent stale session activity from modifying another owner’s state.

## Acceptance criteria

- AC-1: Two rapid dismissals are both visible after reload and survive the storage boundary.
- AC-2: Delayed hydration preserves optimistic dismissals.
- AC-3: A stale owner or generation cannot persist or display another owner’s keys.
- AC-4: A temporary storage read failure cannot overwrite existing saved dismissals.

## Design and implementation

Detailed architecture review. The baseline used an independent read and save, each resolving its own session, and hydration replaced optimistic keys. Bind operations to the owner and generation captured by Home, and run the whole read/modify/write through the existing serialized session boundary. Merge hydration with owner-scoped optimistic dismissals. Retain the encrypted cache key and session cleanup policy. Opt in to propagating storage I/O errors for recurring preferences so a failed read does not enter the mutation as an empty list. General cache reads still degrade to a cache miss. Baseline is GitHub main b5087e5.

## Verification

AC-1 and AC-3 exercise encrypted storage across concurrent dismissals, a new read and a queued account switch. AC-2 and AC-3 use controlled hydration and React renders to exercise optimistic merges and stale callbacks. Dismissals persist across app restart within the existing session. Explicit logout and account switches retain the app’s existing encrypted cache clearing policy. AC-4 injects a transient read failure and verifies the prior encrypted preferences survive.

- `./node_modules/.bin/tsc --noEmit --project tsconfig.json` passed.
- `CI=1 npm run lint` passed.
- `CI=1 npm test -- --runInBand --watchman=false` passed (68 suites, 657 tests).

## Independent review and disposition

Independently reviewed against issue #42, this change record, the complete diff, and the PR head `3b59355da981b7305782fe202ef18c75946ca2fc`. No merge-blocking correctness, architecture, or regression findings remain. Owner and generation scoping, serialized read/modify/write, hydration merge, and transient read failure handling are covered by the submitted tests. Disposition: merge-ready, subject to current-candidate required checks.
