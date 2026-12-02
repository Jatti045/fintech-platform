# Finance Buddy

Finance Buddy is an opt-in pilot for authorized Android and iOS test accounts. Fundleaf authenticates the financial report request. The separate ChatGPT connection authorizes eligible Responses API requests from the device.

## Enablement and rollback

The EAS `production` profile disables Finance Buddy. The internal `development` profile supports authorized pilot testing. OpenAI documents plan usage for qualifying open-source clients and selected private or partner clients. Fundleaf has no recorded approval for public subscription-backed inference and no open-source license. Confirm the applicable distribution path and complete native acceptance before enabling the public profile. A successful sign-in verifies an account connection. Public distribution eligibility requires separate evidence. [OpenAI Quickstart](https://developers.openai.com/siwc/quickstart) · [OpenAI Sign in with ChatGPT terms](https://openai.com/policies/sign-in-with-chatgpt-terms/)

Use a controlled backend and fictional financial data for pilot acceptance. Keep the production backend availability flag off if an older public binary still includes Buddy. The source setting only applies to later builds.

Both controls default to off outside the internal build profile.

| Control | Operation |
| --- | --- |
| `EXPO_PUBLIC_FINANCE_BUDDY_ENABLED=true` | Include the Buddy tab and Profile entry in a controlled Android or iOS build. The direct screen also checks this flag. |
| `FINANCE_BUDDY_ENABLED=true` | Allow the pilot through the authenticated Fundleaf API. Set it on the pilot backend and restart or redeploy that process. |

To stop new AI traffic after distributing a build, turn the backend flag off and restart or redeploy the backend. Confirm authenticated `GET /api/buddy/availability` returns `{"enabled":false}`. Buddy checks availability before authorization, model discovery, and replies. An unreachable API also blocks new OpenAI requests. A request already sent to OpenAI may still finish. Disconnect and Fundleaf account cleanup remain available. These controls use application config and require no database migration.

The SDK 54 config schema does not accept the former `privacy` property in `app.json`. Expo Doctor skips only the upstream directory metadata for two native modules. `buddy-auth` is maintained in this repository, and Plaid Link v13 is built for Expo Modules and the React Native New Architecture even though the directory labels it untested. Native linking and Plaid Sandbox remain acceptance checks. [Plaid Link React Native requirements](https://plaid.com/docs/link/react-native/)

## Native acceptance

Use a fresh native build containing the local `buddy-auth` Expo module on each platform. Expo Go, existing binaries, and the optional web UI preview cannot complete the loopback flow.

- Confirm that a disabled release build hides both entry points, refuses the direct route, and makes no OpenAI calls.
- With an eligible test plan, authorize an account and workspace and return from the browser. Open Profile → Finance Buddy to enable Share summary and select a listed model, then send one fictional question in Buddy. Check that ChatGPT Settings records the usage on the intended plan. Try denial, cancellation and re-consent, a separate workspace, token refresh, an ineligible plan, a usage limit, and remote revocation.
- During a streamed answer, open Profile → Finance Buddy and turn off Share summary. Return to Buddy and verify the visible draft and prior turns cleared and late chunks were discarded. Test assistive announcements, large text, and keyboard behaviour on both platforms.
- Reopen the app immediately after consenting and after withdrawing. Check that the saved model restores only after model discovery validates it. Simulate network failure during discovery. Confirm the sharing switch remains available and sending is unavailable until the catalog loads.
- Start a new chat, change reporting months, switch tabs, and refresh a token. Confirm the sharing preference persists. Switch ChatGPT accounts and confirm fresh consent is required. Disconnect, sign out, and delete a fictional account. Confirm local cleanup even when OpenAI cannot be reached.
- Check narrow Android and iOS screens at enlarged text sizes and verify all three accents in light and dark palettes, including System mode. Test the account and model sheets, TalkBack or VoiceOver, reduced motion, keyboard resize, and streaming while reading earlier messages.

## Local preferences and disclosure

- Finance Buddy stores one opt-in for the currently selected ChatGPT connection. The encrypted record is scoped to the Fundleaf user, provider registration and verified OpenAI subject. Its random nonce must match a device-only Keychain or Keystore witness. Missing, corrupted, or unreadable data starts with sharing off. The old opt-in format cannot verify whether a withdrawal was lost, so users upgrading from that format confirm once.
- Withdrawal first blocks disclosure in memory, cancels the reply and clears the draft, preview and history. It records an off witness and removes the encrypted opt-in independently. Either durable change prevents an old opt-in from restoring. If both mechanisms fail, the UI reports that the opt-out was not saved and offers a retry. If the process ends before either store records the change and both old records are later readable, the old opt-in can still restore. A recorded withdrawal cannot be overridden by that old encrypted record.
- Connection and consent load before model discovery. The device stores the model choice separately from sharing, scoped to the authenticated Fundleaf user, verified provider account and its registration. Switching to another registration preserves that account's model choice and requires fresh consent. Disconnection invalidates its model choice. A temporary catalog failure retains the choice on disk and disables sending. A removed model requires a new choice, or the sole available model is selected automatically.
- Routine token refresh, a new chat, tab changes and month rollover preserve consent. Switching connections, disconnecting and known authorization or eligibility loss require fresh consent. Fundleaf sign-out and account deletion clear the encrypted credentials, preferences and device witness. Conversation data stays in memory.
- The provider confirms Fundleaf session validity, provider availability, account authorization, model availability and current consent before inference. It checks consent again immediately before transport. The stream reader is cancelled on withdrawal. A request already received by OpenAI may still have been processed.

## Data and credentials

- On each explicitly sent question, Fundleaf refreshes its authenticated report for the current UTC accounting month. With sharing enabled, the device sends a bounded set of recent turns and aggregate financial context. The snapshot has an as-of date and distinguishes actual income less net spending from a projected remainder based on expected income. Financial labels appear in untrusted user-role data. Transaction rows, account and budget identifiers, bank credentials, and historical reports are excluded.
- Starting a new chat or reporting month clears the conversation. Cancelling an individual reply preserves the draft and discards the incomplete preview. Long replies are marked if shortened.
- OAuth uses S256 PKCE, a fresh nonce and state, a single-use loopback callback, verified ID-token claims, and explicit plan permission. Account and workspace registrations use separate credential records in the device vault. An OpenAI authorization error preserves a usable refresh token while the connection is recovered. Ineligible accounts stop before additional inference.
- Explicit disconnect attempts revocation of the selected connection. Fundleaf sign-out and successful account deletion attempt revocation of all locally known connections before clearing that account's encrypted device cache. If revocation cannot be confirmed, remove the connection in ChatGPT Settings. Grants on other devices and grants lost during passive session invalidation can be managed there as well. ChatGPT credentials never pass through the Fundleaf API.
- Buddy uses OpenAI's Responses API with `store: false`, a model selected from the linked account's catalog, and no tools. Chat is for budgeting guidance. The provider interface supports separate credential, model and streaming implementations. OpenAI's privacy policy applies to information sent to its service. [OpenAI registration guide](https://developers.openai.com/siwc/token-sharing-open-source/sign-in) · [OpenAI recovery guide](https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery) · [OpenAI privacy policy](https://openai.com/policies/privacy-policy/)

## Module boundaries

`preferences.ts` owns device persistence and the in-process consent revision. `credentials.ts` sequences consent and credential mutations with Fundleaf session changes. `chatgpt-models.ts` handles ChatGPT catalog transport and parsing. The ChatGPT provider combines account authorization, preferences and transport before inference. `use-buddy.ts` coordinates the conversation and supplies action eligibility to Profile and Buddy.

The wider architecture review identified remaining work in Profile's Plaid and monthly reporting flows, transaction editor and row components, the shared RTK Query endpoint and invalidation registry, and legacy Spring service migration. Profile notification settings now have their own hook. Extracting the remaining flows safely depends on pinning their session, request, cache and mutation behavior with targeted tests. Backend migrations should continue through the existing architecture registry and ArchUnit gates.


The legacy `/api/insights/monthly` routes are retained for installed-client compatibility and return 404 by default. The separate `LEGACY_MONTHLY_INSIGHTS_ENABLED=true` setting restores those routes for an explicitly maintained legacy deployment. The existing provider configuration and consent checks still apply. Finance Buddy does not call those routes.
