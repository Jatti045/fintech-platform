# Finance Buddy

Finance Buddy is an opt-in Android and iOS pilot. It uses OpenAI's documented plan authorization from the user's device. Fundleaf authentication controls access to the financial report. The ChatGPT connection only powers Buddy.

## Enablement and rollback

Eligibility for public distribution remains open. The repository has no open-source license and there is no recorded private-client approval. Keep public builds disabled until the distribution path has been confirmed with OpenAI and the native acceptance checks have passed. Test with an authorized account and fictional financial data. [OpenAI Quickstart](https://developers.openai.com/siwc/quickstart) · [OpenAI Sign in with ChatGPT terms](https://openai.com/policies/sign-in-with-chatgpt-terms/)

Both switches default off:

| Control | Operation |
| --- | --- |
| `EXPO_PUBLIC_FINANCE_BUDDY_ENABLED=true` | Include the Buddy tab and Profile entry in a controlled Android or iOS build. The direct screen also checks this flag. |
| `FINANCE_BUDDY_ENABLED=true` | Allow the pilot through the authenticated Fundleaf API. Set it on the pilot backend and restart or redeploy that process. |

To stop new AI traffic after distributing a build, turn the backend flag off and restart or redeploy the backend. Confirm authenticated `GET /api/buddy/availability` returns `{"enabled":false}`. Buddy checks availability before authorization, model discovery, and replies. An unreachable API also blocks new OpenAI requests. A request already sent to OpenAI may still finish. Disconnect and Fundleaf account cleanup remain available. These controls use application config and require no database migration.

## Native acceptance

Use a fresh native build containing the local `buddy-auth` Expo module on each platform. Expo Go, existing binaries, and the optional web UI preview cannot complete the loopback flow.

- Confirm that a disabled release build hides both entry points, refuses the direct route, and makes no OpenAI calls.
- With an eligible test plan, authorize an account and workspace, return from the browser, select a listed model, and send one fictional question. Check that ChatGPT Settings records the usage on the intended plan. Try denial, cancellation and re-consent, a separate workspace, token refresh, an ineligible plan, a usage limit, and remote revocation.
- During a streamed answer, turn off sharing and verify the visible draft and prior turns clear immediately. Confirm late chunks are discarded. Test assistive announcements, large text, and keyboard behaviour on both platforms.
- Restart the app and check local account selection. Disconnect, sign out, and delete a fictional Fundleaf account while OpenAI is unavailable. Confirm local cleanup and the link to ChatGPT connections.

## Data and credentials

- On each explicitly sent question, Fundleaf refreshes its authenticated report for the current UTC accounting month. With sharing enabled, the device sends a bounded set of recent turns and aggregate financial context. The snapshot has an as-of date and distinguishes actual income less net spending from a projected remainder based on expected income. Financial labels appear in untrusted user-role data. Transaction rows, account and budget identifiers, bank credentials, and historical reports are excluded.
- Starting a new chat, switching the ChatGPT account or reporting month, disconnecting, or stopping disclosure clears the in-memory chat. Resuming sharing starts a fresh chat. Cancelling a single reply preserves the draft and discards the incomplete preview. Stopping disclosure cannot recall a request OpenAI already received. Long replies are marked if shortened.
- OAuth uses S256 PKCE, a fresh nonce and state, a single-use loopback callback, verified ID-token claims, and explicit plan permission. Account and workspace registrations use separate credential records in the device vault. An OpenAI authorization error preserves a usable refresh token while the connection is recovered. Ineligible accounts stop before additional inference.
- Explicit disconnect attempts revocation of the selected connection. Fundleaf sign-out and successful account deletion attempt revocation of all locally known connections before clearing that account's encrypted device cache. If revocation cannot be confirmed, remove the connection in ChatGPT Settings. Grants on other devices and grants lost during passive session invalidation can be managed there as well. ChatGPT credentials never pass through the Fundleaf API.
- Buddy uses OpenAI's Responses API with `store: false`, a model selected from the linked account's catalog, and no tools. Chat is for budgeting guidance. The provider interface supports separate credential, model and streaming implementations. OpenAI's privacy policy applies to information sent to its service. [OpenAI registration guide](https://developers.openai.com/siwc/token-sharing-open-source/sign-in) · [OpenAI recovery guide](https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery) · [OpenAI privacy policy](https://openai.com/policies/privacy-policy/)

The legacy `/api/insights/monthly` routes are retained for installed-client compatibility and return 404 by default. The separate `LEGACY_MONTHLY_INSIGHTS_ENABLED=true` setting restores those routes for an explicitly maintained legacy deployment. The existing provider configuration and consent checks still apply. Finance Buddy does not call those routes.
