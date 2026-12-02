import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { __resetSecureStore } from "../../__mocks__/expo-secure-store";
import { BUDDY_CONSENT_WITNESS } from "@/constants/storageKeys";

const owner = "fixture-fundleaf-user";
const account = {
  clientId: "fixture-account", subject: "fixture-verified-subject", status: "connected" as const,
  tokens: { access: "synthetic", expiresAt: 100_000, refreshAfter: 0 },
};

let credentials: typeof import("@/features/buddy/credentials");
let session: typeof import("@/utils/session");
let preferences: typeof import("@/features/buddy/preferences");
function restart() {
  jest.isolateModules(() => {
    credentials = require("@/features/buddy/credentials");
    session = require("@/utils/session");
    preferences = require("@/features/buddy/preferences");
  });
}

const generation = () => session.sessionGeneration();
const enable = (allowed: boolean) => credentials.saveBuddySharing(owner, generation(), account.clientId, allowed);
const sharing = (user = owner, registration = account) => credentials.readBuddySharing(user, generation(), registration);
const consentKey = () => `financial-cache:v1:${owner}:buddy-monthly-summary-sharing-v2`;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  __resetSecureStore();
  jest.doMock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: AsyncStorage }));
  jest.doMock("expo-secure-store", () => SecureStore);
  restart();
  await session.establishSession("fixture-token", { id: owner });
  await credentials.saveBuddyVault(owner, generation(), { accounts: [account], selected: account.clientId });
});

it("restores matching encrypted consent only for the same signed-in user and verified account", async () => {
  expect(await sharing()).toBe(false);
  await enable(true);
  const ciphertext = await AsyncStorage.getItem(consentKey());
  expect(ciphertext).toBeTruthy();
  expect(ciphertext).not.toContain(account.subject);
  expect(await SecureStore.getItemAsync(BUDDY_CONSENT_WITNESS)).not.toContain(account.subject);

  restart();
  expect((await session.getSessionIdentity())?.userId).toBe(owner);
  expect(await sharing()).toBe(true);
  expect(await sharing("different-fundleaf-user")).toBe(false);
  expect(await sharing(owner, { ...account, subject: "different-chatgpt-user" })).toBe(false);
  expect(await sharing(owner, { ...account, clientId: "different-workspace" })).toBe(false);
});

it("rejects corrupted ciphertext and a missing keychain witness after recreation", async () => {
  await enable(true);
  const original = (await AsyncStorage.getItem(consentKey()))!;
  await AsyncStorage.setItem(consentKey(), "{corrupted");
  restart();
  expect(await sharing()).toBe(false);
  await AsyncStorage.setItem(consentKey(), original);
  await SecureStore.deleteItemAsync(BUDDY_CONSENT_WITNESS);
  restart();
  expect(await sharing()).toBe(false);
});

it("ignores an unverifiable v1 grant during migration", async () => {
  let cache!: typeof import("@/utils/encryptedStorage");
  jest.isolateModules(() => { cache = require("@/utils/encryptedStorage"); });
  await cache.writeEncryptedCache(owner, "buddy-monthly-summary-sharing-v1", account);
  restart();
  expect(await sharing()).toBe(false);
});

it.each(["encrypted cache", "keychain"] as const)("survives an immediate restart when the %s cannot write the withdrawal", async failure => {
  await enable(true);
  if (failure === "encrypted cache") {
    jest.mocked(AsyncStorage.removeItem).mockRejectedValueOnce(new Error("cache unavailable"));
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("cache unavailable"));
  } else {
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error("keychain unavailable"));
  }
  await expect(enable(false)).resolves.toBeUndefined();
  restart();
  if (failure === "encrypted cache") expect(await AsyncStorage.getItem(consentKey())).toBeTruthy();
  expect(await sharing()).toBe(false);
});

it("prevents replay of the previous encrypted opt-in after recording a withdrawal", async () => {
  await enable(true);
  const oldCiphertext = (await AsyncStorage.getItem(consentKey()))!;
  await enable(false);
  await AsyncStorage.setItem(consentKey(), oldCiphertext);
  restart();
  expect(await sharing()).toBe(false);
});

it("reports total write failure, blocks the running process and fails closed while storage is unreadable after restart", async () => {
  await enable(true);
  jest.mocked(AsyncStorage.removeItem).mockRejectedValueOnce(new Error("cache unavailable"));
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("cache unavailable"));
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error("keychain unavailable"));
  await expect(enable(false)).rejects.toThrow("keychain unavailable");
  expect(await sharing()).toBe(false);

  restart();
  jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error("keychain unavailable"));
  expect(await sharing()).toBe(false);
  // The fully rejected withdrawal could leave no physical record once stores recover.
  expect(await sharing()).toBe(true);
  await enable(false);
  restart();
  expect(await sharing()).toBe(false);
});

it("a queued withdrawal prevents an earlier in-flight opt-in from recording a witness", async () => {
  const originalWrite = jest.mocked(AsyncStorage.setItem).getMockImplementation()!;
  let finishWrite!: () => void;
  let enterWrite!: () => void;
  const started = new Promise<void>(resolve => { enterWrite = resolve; });
  jest.mocked(AsyncStorage.setItem).mockImplementationOnce((key, value) => new Promise<void>(resolve => {
    enterWrite();
    finishWrite = () => { void originalWrite(key, value).then(resolve); };
  }));
  const superseded = expect(enable(true)).rejects.toMatchObject({ code: "cancelled" });
  await started;
  const withdrawal = enable(false);
  finishWrite();
  await superseded;
  await withdrawal;
  expect(await SecureStore.getItemAsync(BUDDY_CONSENT_WITNESS)).toBe("off");
  restart();
  expect(await sharing()).toBe(false);
});

it("keeps real encrypted model preferences separate by owner, identity and registration", async () => {
  const first = { clientId: account.clientId, subject: account.subject };
  const second = { ...first, clientId: "other-registration" };
  await preferences.writeModelPreference(owner, first, "first-model");
  await preferences.writeModelPreference(owner, second, "second-model");
  restart();
  expect(await preferences.readModelPreference(owner, first)).toBe("first-model");
  expect(await preferences.readModelPreference(owner, second)).toBe("second-model");
  expect(await preferences.readModelPreference("another-owner", first)).toBeUndefined();
  expect(await preferences.readModelPreference(owner, { ...first, subject: "other-subject" })).toBeUndefined();
  expect(await preferences.readModelPreference(owner, { ...first, modelEpoch: "new-connection" })).toBeUndefined();
  expect(await sharing()).toBe(false);
});
