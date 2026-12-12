# Mobile release smoke check

Run from client on a clean checkout with Node 22 and npm ci. CI runs
`EXPO_PUBLIC_API_BASE_URL=https://example.invalid/api npm run smoke:bundle`.
This compiles Android JavaScript and assets without signing. Never publish that output.

Before a release, run the following on an Android emulator with the Android SDK, JDK 17,
a local disposable API on port 8080, empty test database and Plaid Sandbox credentials.
Do not use the development profile URL (it targets the hosted API). Verify the actual
request host before entering credentials. Use an isolated checkout for generated native files.

```sh
adb reverse tcp:8080 tcp:8080
EXPO_PUBLIC_API_BASE_URL=http://localhost:8080/api npx expo run:android
```

1. Register a synthetic account in the test API. Sign in, sign out, relaunch, sign in and verify the account.
2. Create a Food budget for the current month, then create a $12 Food expense, move to the previous month and back. Only the originating month should show it.
3. Edit its name with the keyboard open. Scroll to Save, submit, reopen and check the new name and unchanged amount. Cancel another edit and confirm the saved name remains.
4. Link a sandbox institution with its test credentials. Cancel once, retry, complete Link and check that the app resumes, polling ends and each sandbox transaction appears once.
5. Sign out and verify a second synthetic account cannot see these rows. Destroy the test fixtures.

Record commit, emulator/API version, backend revision and each result in the release record.
Block release on failure or an unavailable required sandbox step. Repeat on iOS with
`npx expo run:ios` and the local URL on a Mac with Xcode before shipping iOS.
