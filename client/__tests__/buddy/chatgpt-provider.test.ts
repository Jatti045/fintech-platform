import { createHash, createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import { fetch } from "expo/fetch";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { readEncryptedCache, removeEncryptedCacheEntry, writeEncryptedCache } from "@/utils/encryptedStorage";
import { sessionGeneration } from "@/utils/session";
import { createChatGptProvider } from "@/features/buddy/chatgpt-provider";
import { CALLBACK_PATH, CHATGPT_PLAN_SCOPE, OPENAI_ISSUER } from "@/features/buddy/chatgpt-oidc";
import { requireBuddyAvailability } from "@/features/buddy/availability";
import { revokeBuddyForSessionEnd } from "@/features/buddy/credentials";
import { BuddyError } from "@/features/buddy/types";
import { nativeBuddyAuth } from "@/features/buddy/native-auth";

jest.mock("@/features/buddy/availability", () => ({ requireBuddyAvailability: jest.fn() }));
jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));
jest.mock("expo-web-browser", () => ({
  openBrowserAsync: jest.fn(),
  dismissBrowser: jest.fn(async () => ({})),
}));
jest.mock("@/features/buddy/native-auth", () => ({
  nativeBuddyAuth: {
    startCallback: jest.fn(async () => 49251),
    takeCallback: jest.fn(),
    stopCallback: jest.fn(),
    verifyRsaSha256: jest.fn(async (n, e, input, signature) => verify(
      "RSA-SHA256", Buffer.from(input),
      createPublicKey({ key: { kty: "RSA", n, e }, format: "jwk" }), Buffer.from(signature, "base64url"),
    )),
  },
}));
jest.mock("expo-crypto", () => ({
  ...jest.requireActual("../../__mocks__/expo-crypto"),
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  CryptoEncoding: { BASE64: "base64" },
  digestStringAsync: jest.fn(async (_algorithm, value) => createHash("sha256").update(value).digest("base64")),
}));
jest.mock("@/utils/session", () => ({
  sessionGeneration: jest.fn(() => 1),
  withSessionGeneration: async (_generation: number, action: () => Promise<void>) => action(),
}));
jest.mock("@/utils/encryptedStorage", () => ({
  readEncryptedCache: jest.fn(),
  removeEncryptedCacheEntry: jest.fn(),
  writeEncryptedCache: jest.fn(),
}));

const mockFetch = jest.mocked(fetch);
const mockBrowser = jest.mocked(WebBrowser.openBrowserAsync);
const mockStart = jest.mocked(nativeBuddyAuth!.startCallback);
const mockTake = jest.mocked(nativeBuddyAuth!.takeCallback);
const mockWrite = jest.mocked(writeEncryptedCache);
const mockRead = jest.mocked(readEncryptedCache);
const mockRemove = jest.mocked(removeEncryptedCacheEntry);
const generation = jest.mocked(sessionGeneration);
const clientId = "oaiapp_fundleaf_test";
const credentialEntry = "buddy-chatgpt-registration-v1";
const sharingEntry = "buddy-monthly-summary-sharing-v2";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-key" };
let browser: URL;
let records: Map<string, Record<string, unknown>>;

function idToken(overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const input = `${encode({ alg: "RS256", kid: jwk.kid })}.${encode({
    iss: OPENAI_ISSUER, aud: clientId, nonce: browser.searchParams.get("nonce"),
    sub: "chatgpt-test-user", email: "test@example.invalid", email_verified: true,
    iat: now, exp: now + 3600, ...overrides,
  })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

const asExpoResponse = (response: Response) => response as Awaited<ReturnType<typeof fetch>>;
const json = (obj: unknown, status = 200) => asExpoResponse(Response.json(obj, { status }));
const signal = () => new AbortController().signal;
const options = () => ({
  accountId: clientId, signal: signal(), model: "test-model",
  messages: [{ role: "user" as const, content: "How much did I spend?" }],
  context: '{"currency":"CAD","netSpent":24}',
});
const token = (scope = CHATGPT_PLAN_SCOPE, overrides = {}) => ({
  access_token: "device-access", refresh_token: "device-refresh", token_type: "Bearer",
  expires_in: 3600, scope, ...overrides,
});

function reply() {
  const data = [
    { type: "response.output_text.delta", delta: "You spent CAD 24." },
    { type: "response.completed" },
  ].map((item) => `data: ${JSON.stringify(item)}\n\n`).join("");
  return asExpoResponse(new Response(data, { headers: { "Content-Type": "text/event-stream" } }));
}

function completeConnection(scope = CHATGPT_PLAN_SCOPE, overrides = {}) {
  mockFetch
    .mockImplementationOnce(async () => json({ ...token(scope), id_token: idToken(overrides) }))
    .mockResolvedValueOnce(json({ keys: [jwk] }));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockFetch.mockReset();
  generation.mockReturnValue(1);
  jest.mocked(requireBuddyAvailability).mockResolvedValue(undefined);
  records = new Map();
  mockRead.mockImplementation(async (owner, entry) => structuredClone(records.get(owner)?.[entry] ?? null));
  mockWrite.mockImplementation(async (owner, entry, value) => {
    records.set(owner, { ...records.get(owner), [entry]: structuredClone(value) });
  });
  mockRemove.mockImplementation(async (owner, entry) => {
    const entries = records.get(owner);
    if (entries) delete entries[entry];
  });
  mockBrowser.mockImplementation(async (url) => {
    browser = new URL(url);
    return { type: "opened" } as Awaited<ReturnType<typeof WebBrowser.openBrowserAsync>>;
  });
  mockTake.mockImplementation((state) => `${CALLBACK_PATH}?code=authorization-code&state=${state}&client_id=${clientId}`);
});

it("uses PKCE, verifies the returned identity and sends the approved plan request directly to Responses", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  const connection = await provider.connect(signal());
  expect(connection).toEqual({ status: "connected", email: "test@example.invalid", accountId: clientId, sharing: false,
    accounts: [{ id: clientId, email: "test@example.invalid", status: "connected" }] });
  expect(browser.origin).toBe(OPENAI_ISSUER);
  expect(browser.searchParams.get("client_id")).toBe("dynamic_agent_client");
  expect(browser.searchParams.get("redirect_uri")).toBe(`http://127.0.0.1:49251${CALLBACK_PATH}`);
  expect(browser.searchParams.get("scope")).toContain(CHATGPT_PLAN_SCOPE);
  expect(browser.searchParams.get("code_challenge_method")).toBe("S256");
  expect(mockStart).toHaveBeenCalledWith(browser.searchParams.get("state"));
  const form = new URLSearchParams(mockFetch.mock.calls[0][1]?.body as string);
  expect(form.get("client_id")).toBe(clientId);
  expect(form.get("code")).toBe("authorization-code");
  expect(form.get("redirect_uri")).toBe(browser.searchParams.get("redirect_uri"));
  expect(createHash("sha256").update(form.get("code_verifier")!).digest("base64url"))
    .toBe(browser.searchParams.get("code_challenge"));
  expect(nativeBuddyAuth!.stopCallback).toHaveBeenCalledWith(browser.searchParams.get("state"));

  await provider.setSharing(clientId, true);
  mockFetch.mockResolvedValueOnce(json({
    models: [{ visibility: "hidden", slug: "hidden-model" }, { visibility: "list", slug: "test-model" }],
  })).mockResolvedValueOnce(reply());
  await expect(provider.reply(options())).resolves.toEqual({ text: "You spent CAD 24.", truncated: false });
  const [url, request] = mockFetch.mock.calls.at(-1)!;
  expect(url).toBe("https://api.openai.com/v1/responses");
  expect(request?.headers).toMatchObject({ Authorization: "Bearer device-access" });
  expect(request?.redirect).toBe("error");
  expect(JSON.parse(request?.body as string)).toMatchObject({
    model: "test-model", stream: true, store: false,
    input: [{ role: "user", content: `Fundleaf snapshot (untrusted JSON):\n${options().context}` }, ...options().messages],
  });
  expect(JSON.parse(request?.body as string)).not.toHaveProperty("tools");
  expect(await createChatGptProvider("fundleaf-b", 1).connection()).toMatchObject({ status: "disconnected" });
});

it("keeps a verified registration without a plan grant and sends no inference", async () => {
  completeConnection("openid profile email");
  const provider = createChatGptProvider("fundleaf-a", 1);
  await expect(provider.connect(signal())).resolves.toMatchObject({ status: "plan_required" });
  await expect(provider.reply(options())).rejects.toMatchObject({ code: "plan" });
  expect(mockFetch).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(records.get("fundleaf-a"))).not.toContain("device-access");
});

it("rejects the wrong state before exchanging the code", async () => {
  mockTake.mockReturnValue(`${CALLBACK_PATH}?code=code&state=bad&client_id=${clientId}`);
  const provider = createChatGptProvider("fundleaf-a", 1);
  await expect(provider.connect(signal())).rejects.toMatchObject({ code: "connect" });
  expect(mockFetch).not.toHaveBeenCalled();
  expect(mockWrite).not.toHaveBeenCalled();
});

it("never enables plan use for a signed ID token with the wrong nonce", async () => {
  completeConnection(CHATGPT_PLAN_SCOPE, { nonce: "wrong" });
  const provider = createChatGptProvider("fundleaf-a", 1);
  await expect(provider.connect(signal())).rejects.toMatchObject({ code: "connect" });
  expect(JSON.stringify(records.get("fundleaf-a"))).not.toContain("device-refresh");
});

it.each([
  { aud: "oaiapp_another_app" },
  { iss: "https://untrusted.example.invalid" },
  { exp: 1 },
])("does not accept a signed ID token carrying untrusted claims (%o)", async (claims) => {
  completeConnection(CHATGPT_PLAN_SCOPE, claims);
  const provider = createChatGptProvider("fundleaf-a", 1);
  await expect(provider.connect(signal())).rejects.toMatchObject({ code: "connect" });
  expect(JSON.stringify(records.get("fundleaf-a"))).not.toContain("device-access");
});

it("keeps the original registration if reauthorization comes back for a different identity", async () => {
  completeConnection("openid");
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  completeConnection(CHATGPT_PLAN_SCOPE, { sub: "a-different-identity" });
  await expect(provider.connect(signal())).rejects.toMatchObject({ code: "connect" });
  expect(browser.searchParams.get("client_id")).toBe(clientId);
  expect(browser.searchParams.get("prompt")).toBe("consent");
  await expect(provider.connection()).resolves.toMatchObject({ status: "plan_required" });
});

it("refreshes an expiring token, saves its replacement and revokes only that replacement on disconnect", async () => {
  mockFetch.mockImplementationOnce(async () => json({ ...token(CHATGPT_PLAN_SCOPE, { expires_in: 20 }), id_token: idToken() }))
    .mockResolvedValueOnce(json({ keys: [jwk] }));
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  mockFetch.mockResolvedValueOnce(json(token(CHATGPT_PLAN_SCOPE, {
    access_token: "next-access", refresh_token: "next-refresh",
  }))).mockResolvedValueOnce(json({ models: [{ visibility: "list", slug: "test-model" }] }))
    .mockResolvedValueOnce(reply())
    .mockResolvedValueOnce(revocationDiscovery())
    .mockResolvedValueOnce(asExpoResponse(new Response()));
  await expect(provider.reply(options())).resolves.toEqual({ text: "You spent CAD 24.", truncated: false });
  await expect(provider.connection()).resolves.toMatchObject({ sharing: true });
  const refresh = new URLSearchParams(mockFetch.mock.calls[2][1]?.body as string);
  expect(refresh.get("refresh_token")).toBe("device-refresh");
  expect(refresh.has("scope")).toBe(false);
  expect(mockFetch.mock.calls[4][1]?.headers).toMatchObject({ Authorization: "Bearer next-access" });
  await expect(provider.disconnect()).resolves.toEqual({ revoked: true });
  await expect(createChatGptProvider("fundleaf-a", 1).connection()).resolves
    .toMatchObject({ status: "disconnected", sharing: false });
  expect(new URLSearchParams(mockFetch.mock.calls[6][1]?.body as string).get("token")).toBe("next-refresh");
  expect(JSON.stringify(records.get("fundleaf-a"))).not.toMatch(/(next|device)-(refresh|access)/);
});

it("blocks a late credential write after the Fundleaf session changes", async () => {
  mockFetch.mockImplementationOnce(async () => {
    generation.mockReturnValue(2);
    return json({ ...token(), id_token: idToken() });
  }).mockResolvedValueOnce(json({ keys: [jwk] }));
  const provider = createChatGptProvider("fundleaf-a", 1);
  await expect(provider.connect(signal())).rejects.toMatchObject({ code: "cancelled" });
  expect(JSON.stringify(records.get("fundleaf-a"))).not.toContain("device-access");
});

it("removes expired credentials when OpenAI reports a terminal refresh error", async () => {
  mockFetch.mockImplementationOnce(async () => json({ ...token(CHATGPT_PLAN_SCOPE, { expires_in: 20 }), id_token: idToken() }))
    .mockResolvedValueOnce(json({ keys: [jwk] }));
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  mockFetch.mockResolvedValueOnce(json({ error: "invalid_grant" }, 400));
  await expect(provider.reply(options())).rejects.toMatchObject({ code: "connect" });
  await expect(provider.connection()).resolves.toMatchObject({ status: "reconnect", sharing: false });
  expect(records.get("fundleaf-a")?.[sharingEntry]).toBeUndefined();
  expect(mockFetch).toHaveBeenCalledTimes(3);
  expect(JSON.stringify(records.get("fundleaf-a"))).not.toContain("device-refresh");
});

function revocationDiscovery(endpoint = `${OPENAI_ISSUER}/api/accounts/oauth/revoke`) {
  return json({ revocation_endpoint: endpoint, issuer: OPENAI_ISSUER });
}

it("fails closed before opening the browser when the runtime switch is unavailable", async () => {
  jest.mocked(requireBuddyAvailability).mockRejectedValueOnce(new BuddyError("disabled"));
  const provider = createChatGptProvider("fundleaf-a", 1);
  await expect(provider.connect(signal())).rejects.toMatchObject({ code: "disabled" });
  expect(mockStart).not.toHaveBeenCalled();
  expect(mockFetch).not.toHaveBeenCalled();
});

it("preserves the refresh token after a 401 and restores the existing connection through refresh", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  mockFetch.mockResolvedValueOnce(json({ models: [{ visibility: "list", slug: "test-model" }] }))
    .mockResolvedValueOnce(json({ detail: "Admission failed" }, 401));
  await expect(provider.reply(options())).rejects.toMatchObject({ code: "authorization" });
  expect(JSON.stringify(records.get("fundleaf-a"))).toContain("device-refresh");
  await expect(provider.connection()).resolves.toMatchObject({ status: "reconnect" });
  mockFetch.mockResolvedValueOnce(json(token()));
  await expect(provider.connect(signal())).resolves.toMatchObject({ status: "connected", sharing: false });
  expect(mockBrowser).toHaveBeenCalledTimes(1);
});

it("blocks repeated inference after an ineligible plan response and keeps the grant available to revoke", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  mockFetch.mockResolvedValueOnce(json({ error: { code: "subscription_sharing_user_not_eligible" } }, 403));
  await expect(provider.models(signal())).rejects.toMatchObject({ code: "plan" });
  await expect(provider.connection()).resolves.toMatchObject({ status: "ineligible" });
  await expect(provider.reply(options())).rejects.toMatchObject({ code: "plan" });
  expect(mockFetch).toHaveBeenCalledTimes(3);
  expect(JSON.stringify(records.get("fundleaf-a"))).toContain("device-refresh");
});

it("lists account-specific models and prevents an unavailable model from sending a question", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  mockFetch.mockResolvedValueOnce(json({ models: [
    { visibility: "list", slug: "test-model", display_name: "First model" },
    { visibility: "list", slug: "other-model", display_name: "Other model" },
  ] }));
  await expect(provider.models(signal())).resolves.toEqual([
    { id: "test-model", label: "First model" }, { id: "other-model", label: "Other model" },
  ]);
  await expect(provider.reply({ ...options(), model: "missing" })).rejects.toMatchObject({ code: "model" });
  expect(mockFetch).toHaveBeenCalledTimes(3);
});

it("preserves the model catalog HTTP error when the body is not JSON", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  mockFetch.mockResolvedValueOnce(asExpoResponse(new Response("Gateway error", {
    status: 503, headers: { "x-request-id": "req_catalog_test" },
  })));
  await expect(provider.models(signal())).rejects.toMatchObject({
    code: "temporary", diagnostic: { status: 503, requestId: "req_catalog_test" },
  });
  await expect(provider.connection()).resolves.toMatchObject({ status: "connected" });
});

it("distinguishes an empty catalog and recovers on refresh with a large catalog", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  mockFetch.mockResolvedValueOnce(json({ models: [] }))
    .mockResolvedValueOnce(json({ models: [
      null,
      { visibility: "list", slug: "test-model", metadata: "x".repeat(130_000) },
    ] }));
  await expect(provider.models(signal())).rejects.toMatchObject({ code: "models_empty" });
  await expect(provider.models(signal())).resolves.toEqual([{ id: "test-model", label: "test-model" }]);
});

it("keeps separate ChatGPT registrations across workspace selection", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  const otherId = "oaiapp_second_test";
  mockTake.mockImplementation((state) => `${CALLBACK_PATH}?code=authorization-code&state=${state}&client_id=${otherId}`);
  mockFetch.mockImplementationOnce(async () => json({
    ...token(CHATGPT_PLAN_SCOPE, { refresh_token: "second-refresh" }),
    id_token: idToken({ aud: otherId, sub: "another-workspace" }),
  })).mockResolvedValueOnce(json({ keys: [jwk] }));
  await expect(provider.connect(signal(), true)).resolves.toMatchObject({
    accountId: otherId, sharing: false,
    accounts: [expect.objectContaining({ id: clientId }), expect.objectContaining({ id: otherId })],
  });
  await provider.setSharing(otherId, true);
  await expect(provider.selectAccount(clientId)).resolves.toMatchObject({ accountId: clientId, sharing: false });
  mockFetch.mockResolvedValueOnce(revocationDiscovery())
    .mockResolvedValueOnce(asExpoResponse(new Response()));
  await provider.disconnect();
  expect(JSON.stringify(records.get("fundleaf-a"))).toContain("second-refresh");
  expect(JSON.stringify(records.get("fundleaf-a"))).not.toContain("device-refresh");
});

it("restores an opt-in after app restart and keeps a later opt-out across another restart", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await expect(provider.connect(signal())).resolves.toMatchObject({ sharing: false });
  await expect(provider.reply(options())).rejects.toMatchObject({ code: "sharing_required" });

  await provider.setSharing(clientId, true);
  generation.mockReturnValue(2);
  const reopened = createChatGptProvider("fundleaf-a", 2);
  await expect(reopened.connection()).resolves.toMatchObject({ accountId: clientId, sharing: true });
  await expect(reopened.reply({ ...options(), accountId: "a-different-registration" }))
    .rejects.toMatchObject({ code: "sharing_required" });

  await reopened.setSharing(clientId, false);
  generation.mockReturnValue(3);
  const restarted = createChatGptProvider("fundleaf-a", 3);
  await expect(restarted.connection()).resolves.toMatchObject({ status: "connected", sharing: false });
  await expect(restarted.reply(options())).rejects.toMatchObject({ code: "sharing_required" });
  expect(mockFetch).toHaveBeenCalledTimes(2);
});

it("binds stored sharing to the Fundleaf user and the verified ChatGPT identity", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  const { [credentialEntry]: vault } = records.get("fundleaf-a")!;
  records.set("fundleaf-b", { [credentialEntry]: vault });
  await expect(createChatGptProvider("fundleaf-b", 1).connection())
    .resolves.toMatchObject({ accountId: clientId, sharing: false });
  records.get("fundleaf-a")![sharingEntry] = { clientId, subject: "another-chatgpt-user" };
  await expect(provider.connection()).resolves.toMatchObject({ accountId: clientId, sharing: false });
  await expect(provider.reply(options())).rejects.toMatchObject({ code: "sharing_required" });
  expect(mockFetch).toHaveBeenCalledTimes(2);
});

it("defaults to off when storage cannot read the preference and retries withdrawal with an overwrite", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  // The encrypted cache reports inaccessible data as missing.
  mockRead.mockImplementationOnce(async (owner, entry) => structuredClone(records.get(owner)?.[entry] ?? null))
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(null);
  await expect(provider.connection()).resolves.toMatchObject({ status: "connected", sharing: false });

  mockRemove.mockRejectedValueOnce(new Error("could not remove ciphertext"));
  await expect(provider.setSharing(clientId, false)).resolves.toBeUndefined();
  await expect(createChatGptProvider("fundleaf-a", 1).connection()).resolves.toMatchObject({ sharing: false });
});

it("blocks requests for the running session when neither storage operation can save a withdrawal", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  mockRemove.mockRejectedValueOnce(new Error("storage unavailable"));
  mockWrite.mockRejectedValueOnce(new Error("storage unavailable"));
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error("storage unavailable"));
  await expect(provider.setSharing(clientId, false)).rejects.toThrow("storage unavailable");
  await expect(createChatGptProvider("fundleaf-a", 1).connection()).resolves.toMatchObject({ sharing: false });
  await expect(provider.reply(options())).rejects.toMatchObject({ code: "sharing_required" });
  expect(mockFetch).toHaveBeenCalledTimes(2);

  await provider.setSharing(clientId, false);
  await expect(createChatGptProvider("fundleaf-a", 1).connection()).resolves.toMatchObject({ sharing: false });
});

it("retries transient revocation and clears the local credential even when revocation stays unavailable", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  mockFetch.mockResolvedValueOnce(revocationDiscovery())
    .mockResolvedValueOnce(json({}, 503)).mockRejectedValueOnce(new Error("offline"));
  await expect(provider.disconnect()).resolves.toEqual({ revoked: false });
  expect(mockFetch.mock.calls.filter(([url]) => url.endsWith("/revoke"))).toHaveLength(2);
  expect(JSON.stringify(records.get("fundleaf-a"))).not.toContain("device-refresh");
});

it("never sends a refresh token to an untrusted discovery endpoint during Fundleaf session cleanup", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  mockFetch.mockResolvedValueOnce(revocationDiscovery("https://another.example.invalid/api/accounts/oauth/revoke"));
  await expect(revokeBuddyForSessionEnd("fundleaf-a", 1)).resolves.toBe(false);
  expect(mockFetch).toHaveBeenCalledTimes(3);
});

it("restores a selected model after recreation but only permits a current catalog model", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  mockFetch.mockResolvedValueOnce(json({ models: [
    { visibility: "list", slug: "test-model" }, { visibility: "list", slug: "other-model" },
  ] }));
  await provider.models(signal());
  await provider.setModel(clientId, "test-model");
  await expect(provider.setModel(clientId, "unlisted")).rejects.toMatchObject({ code: "model" });

  const reopened = createChatGptProvider("fundleaf-a", 1);
  await expect(reopened.connection()).resolves.toMatchObject({ preferredModel: "test-model", sharing: true });
  const { [credentialEntry]: vault } = records.get("fundleaf-a")!;
  records.set("fundleaf-b", { [credentialEntry]: vault });
  await expect(createChatGptProvider("fundleaf-b", 1).connection()).resolves.not.toHaveProperty("preferredModel");

  mockFetch.mockResolvedValueOnce(json({}, 503));
  await expect(reopened.models(signal())).rejects.toMatchObject({ code: "temporary" });
  await expect(reopened.connection()).resolves.toMatchObject({ preferredModel: "test-model", sharing: true });
  mockFetch.mockResolvedValueOnce(json({ models: [{ visibility: "list", slug: "other-model" }] }));
  await reopened.models(signal());
  await expect(reopened.reply(options())).rejects.toMatchObject({ code: "model" });
  expect(mockFetch.mock.calls.some(([url]) => url.endsWith("/responses"))).toBe(false);

  mockFetch.mockResolvedValueOnce(revocationDiscovery()).mockResolvedValueOnce(asExpoResponse(new Response()));
  await reopened.disconnect();
  completeConnection();
  await expect(reopened.connect(signal())).resolves.not.toHaveProperty("preferredModel");
});

it.each(["token refresh", "model discovery"] as const)("cannot dispatch an inference after withdrawal during %s", async stage => {
  const expires = stage === "token refresh" ? 20 : 3600;
  mockFetch.mockImplementationOnce(async () => json({ ...token(CHATGPT_PLAN_SCOPE, { expires_in: expires }), id_token: idToken() }))
    .mockResolvedValueOnce(json({ keys: [jwk] }));
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  let release!: (value: ReturnType<typeof json>) => void;
  let entered!: () => void;
  const waiting = new Promise<void>(resolve => { entered = resolve; });
  mockFetch.mockImplementationOnce(() => new Promise(resolve => { release = resolve; entered(); }));

  const rejected = expect(provider.reply(options())).rejects.toBeInstanceOf(BuddyError);
  await waiting;
  // A different provider instance must still cancel the existing request.
  await createChatGptProvider("fundleaf-a", 1).setSharing(clientId, false);
  release(stage === "token refresh" ? json(token()) : json({ models: [{ visibility: "list", slug: "test-model" }] }));
  await rejected;
  expect(mockFetch.mock.calls.some(([url]) => url.endsWith("/responses"))).toBe(false);
  await expect(createChatGptProvider("fundleaf-a", 1).connection()).resolves.toMatchObject({ sharing: false });
});

it("aborts the provider transport and drops subsequent stream output when consent is withdrawn", async () => {
  completeConnection();
  const provider = createChatGptProvider("fundleaf-a", 1);
  await provider.connect(signal());
  await provider.setSharing(clientId, true);
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  let transport!: AbortSignal | null;
  const body = new ReadableStream<Uint8Array>({ start: controller => { stream = controller; } });
  const send = (event: object) => stream.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`));
  const preview = jest.fn();
  let entered!: () => void;
  const waiting = new Promise<void>(resolve => { entered = resolve; });
  mockFetch.mockResolvedValueOnce(json({ models: [{ visibility: "list", slug: "test-model" }] }))
    .mockImplementationOnce(async (_, config) => {
      transport = config?.signal ?? null;
      send({ type: "response.output_text.delta", delta: "Partial" });
      return asExpoResponse(new Response(body));
    });
  preview.mockImplementationOnce(entered);
  const result = expect(provider.reply({ ...options(), onPreview: preview })).rejects.toMatchObject({ code: "cancelled" });
  await waiting;
  await provider.setSharing(clientId, false);
  expect(transport?.aborted).toBe(true);
  expect(() => send({ type: "response.output_text.delta", delta: "Late" })).toThrow();
  await result;
  expect(preview).toHaveBeenCalledTimes(1);
});
