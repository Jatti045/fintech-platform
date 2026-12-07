# Remove verified dead code and obsolete repository artifacts

Issue or originating request: Fundleaf codebase cleanup
Type: refactor

## Requirements

Inspect the client, backend, resources, configuration, scripts and documentation for unreachable code and obsolete artifacts. Check framework registration, configuration, public entry points, CI and installed-client compatibility before removing anything. Preserve historical and governance records, retain uncertain candidates, and defer changes overlapping open PR #34 or its separate site checkout fix.

## Acceptance criteria

- AC-1: Each removal has repository evidence that no supported runtime path, test, asset reference, CI step, or documented command requires it.
- AC-2: Preserve client routes and native configuration, backend public and persistence contracts, and documented build workflows.
- AC-3: Verify relevant client checks and record results, limits and overlap with PR #34.

## Design and implementation

Implementation and level 3 architecture review covered multiple repository surfaces because framework discovery and installed-client compatibility can hide dependencies. The proposed diff is limited to disconnected client components, unreferenced Expo starter or superseded artwork, generated IDE metadata and the broken starter reset script. Keep the existing `build:web` command available by forwarding it to the same Metro export command used in the root README.

The clean baseline is `60ef2d19b36535acce539f60931b80e013db280c`. The three-dot comparison against `upstream/accounts` (PR #34) listed 76 changed paths, all in backend or documentation areas. None overlaps the proposed paths.

| Candidate | Evidence and disposition |
| --- | --- |
| `Expandable`, `BrandIcon`, `FundleafLogo`, `PlaidLinkConnectedDialog`, `TransactionOverviewHeader`, `TxSearchBar` | Whole-tree name and module-path searches found their definitions only. Each module lives outside Expo Router's `app/` and none is reached by a dynamic import or barrel. The Profile route imports and renders `PostConnectionDialog` for the bank link workflow. The transaction route still reaches the shared search and amount logic through live consumers. |
| `assets/fonts/SpaceMono-Regular.ttf`, `assets/images/icon.png`, `assets/images/splash-icon.png` | No references from source, test, or configuration. `app.json` declares icons, notification icon, favicon and splash art under `assets/fundleaf-brand-assets/`. The root layout and authentication screen load art from the same active brand directory. Retain the documented brand source and export set. |
| `reset-project` | Points at `scripts/reset-project.js`, which is absent from the tracked tree. No workflow, test or documentation calls it. |
| `build:web` | Preserve the npm command and align it with the root README's static Metro build, `expo export --platform web`. |
| `client.iml` | Contains only generated Web module metadata and a reference to its own directory. No project or CI config references it. Ignore regenerated client `.iml` files as editor metadata. |
| Routes and backend classes | Keep `dock-preview` because Expo discovers it from its path and the root stack config and route tests explicitly use it. Keep `SnapshotFinancialReportAdapter` because Spring discovers its `@Service` and injects it into users of `FinancialReportService`. Keep controllers, migrations, historically retained SQL, audit and governance files. |
| Dependencies and pipeline | Leave packages, native registration and CI configuration intact. Import searches alone cannot establish native autolinking and plugin safety. The shared site Git entry lacks a corresponding `.gitmodules` entry on the base, a separate fix outside this cleanup. |

## Verification

- AC-1 and AC-2: Reviewed the final client diff and searched the tracked tree and PR #34 head for references to removed modules and legacy assets. Checked the configured route and asset entry points, Spring registration, migration locations and CI scripts. No overlap with PR #34.
- AC-3: The coordinating maintainer session reproduced the exact client diff in a scratch checkout with Node 26 and dependencies copied from the existing checkout. Direct dependency versions matched the lockfile. TypeScript and Expo lint passed. Jest passed 66 suites and 652 tests. `CI=1 EXPO_OFFLINE=1 EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:8080 npm run build:web` exported 21 static routes. The initial export without the documented API setting stopped for the missing setting.
- A clean offline `npm ci` could not complete because the npm cache lacked an archive. The clean Node 22 CI run remains pending and inherits the baseline checkout issue related to the missing `.gitmodules` entry, addressed separately. No backend code changed, so local backend verification was outside this diff's verification scope.

## Risks, rollout and rollback

No database migration or server deployment. Revert the cleanup commit to restore the removed files or scripts. The regular client web build will exercise the changed npm command.

## Independent review and disposition

Independent Level 3 review of `de1c8a73a72232825d798f9301df6125f66d074a` against main `197c143e3cc476b95cef5b9936c988440a41299a` found no material code blocker. The integrated candidate has no live references to the removed components or legacy assets. Expo Router discovers routes under `app/`; the removed components were outside it. Native configuration points to retained brand assets, and the revised web command matches the README. No cleanup paths overlapped the previously merged Accounts or agent-workflow changes. The integrated candidate passed `git diff --cached --check`.

The prior hosted run [47746866739](https://github.com/Jatti045/fintech-platform/actions/runs/47746866739) failed during checkout. Main now incorporates the site gitlink repair from PR #34. Integration restores the repaired tree while preserving this branch's cleanup diff. Fresh hosted checks are required before merge.
