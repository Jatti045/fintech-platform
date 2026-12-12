# Verify and prune unused mobile dependencies / Add a mobile bundle and native smoke gate

Issue or originating request: #50, #57
Type: improvement

## Requirements

- #50 Recheck current `main` and related open PRs. Check imports, dynamic resolution, Expo config and plugins, native autolinking, scripts and dependency chains. Evaluate @expo/ngrok separately.
- #57 Recheck current `main` and related open PRs. Check current build/test fixtures, available CI infrastructure and Expo build profiles. Identify which tests can run without production systems or signing.

## Acceptance criteria

- AC-50 Remove only confirmed unused direct dependencies, regenerate the lockfile, and verify clean install, tests, bundle export and applicable native build checks.
- AC-57 Add a repeatable bundle smoke check and a documented, runnable native smoke path covering sign-in, month change, keyboard-safe transaction editing and bank-link return with synthetic data. Keep existing gates and report coverage limits.

## Design and implementation

Baseline d7c2ec2. Implementation and architecture review apply.

No code, plugins or scripts referenced Clerk, react-native-date-picker or the three removed picker libraries. Retain ngrok for Expo tunneling. The client job now exports Android after Jest. Follow client/NATIVE_SMOKE.md for local dev builds, sign-in, calendar, keyboard and sandbox return.

## Verification

npm ci installed 1564 packages. TypeScript and Expo lint passed. A Home test failed under local time, then TZ=UTC npm test -- --runInBand --watchman=false passed all 692 tests. npm run smoke:bundle exported a 6.12 MB Hermes bundle. Native builds and interactive device flows remain unverified.

## Independent review and disposition

See PR for exact-head review and CI. Pending at submission.
