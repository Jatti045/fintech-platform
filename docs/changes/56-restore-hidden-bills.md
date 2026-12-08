# Add Undo and restore for hidden recurring bills

Issue or originating request: #56
Type: feature

## Requirements

Give Home users immediate Undo when they hide a bill and a discoverable way to restore a previously hidden bill. Retain owner isolation, stable series identity and the current session’s encrypted storage.

## Acceptance criteria

- AC-1: A newly hidden bill offers Undo and announces feedback to assistive technology.
- AC-2: A hidden bill can be restored later, including when the current predictions no longer include the series.
- AC-3: Restores are ordered with dismissals, survive an app restart in the same authenticated session and do not cross owner changes.

## Design and implementation

Detailed architecture review. Home previously provided one dismissal action and no recovery route. The prediction API identifies series by a normalized merchant key. Reuse the existing persisted keys and serialized session boundary from #42, without storing additional merchant metadata. Use prediction names when available and the stored merchant key otherwise. Keep optimistic changes in the current owner’s Home state and overlay them on delayed hydration. The hidden list stays reachable when every current bill is hidden. Pending operations update the current view immediately. Native storage I/O failures and browser sessions announce that the change is temporary. Native storage persists successful actions across restart within the same authenticated session. GitHub main baseline is b5087e5. This change stacks on PR #64. After PR #64 merges, rebase the restore-only commit onto main if the prerequisite was squash merged, retarget this PR to main and rerun CI.

## Verification

AC-1 and AC-2 are covered in the Home route and card tests. They exercise Undo, hidden-list navigation, accessible status, an empty report and restoring a series missing from current predictions. AC-3 is covered by encrypted storage and hook tests for a fresh read, a queued Undo, an account switch, delayed hydration, browser behavior and native read/write failures. Physical device and screen-reader checks were not run.

- `./node_modules/.bin/tsc --noEmit --project tsconfig.json` passed.
- `CI=1 npm run lint` passed.
- `CI=1 npm test -- --runInBand --watchman=false` passed (68 suites, 667 tests).

## Independent review and disposition

Pending.
