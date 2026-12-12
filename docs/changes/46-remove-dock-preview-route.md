# Remove the mock dock preview route

Issue or originating request: #46
Type: refactor

## Requirements

Remove the authenticated mock tab route from production routing. Retain a development fixture if current use requires it.

## Acceptance criteria

- AC-1: The mock dock is absent from Expo Router registration and file-based routes.
- AC-2: Home, auth and setup guards continue to pass their routing tests.

## Design and implementation

Standard architecture review. Expo Router discovered five files under app/dock-preview in addition to its root stack registration. Searches found the obsolete preview component used only by the mock pages, and no developer entry point or links to preserve. Remove the preview and its pages. Normal tabs already render FundleafTabBar. Baseline is GitHub main b5087e5.

## Verification

AC-1: Repository and filesystem searches confirm the preview route files, component and root registration are gone. AC-2: RootLayoutAuthRouting tests preserve redirects for auth, account setup and real tabs.

- `./node_modules/.bin/tsc --noEmit --project tsconfig.json` passed.
- `CI=1 npm run lint` passed.
- `CI=1 npm test -- --runInBand --watchman=false` passed (66 suites, 652 tests).

- `CI=1 EXPO_NO_TELEMETRY=1 EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:8080 npm run build:web -- --output-dir /tmp/fundleaf-home-46-export` passed. The Expo production export listed 17 routes, including real Home, auth and account setup, with no dock-preview route or artifact.

## Independent review and disposition

Independently reviewed against issue #46, this change record, the complete diff, and the PR head `9a3a8aa8e49b67bfb21334e50e56d36791576c9d`. No correctness, architecture, or regression findings remain. The obsolete preview route files and registration are removed while production tab routing and guards remain. Disposition: merge-ready, subject to current-candidate required checks.
