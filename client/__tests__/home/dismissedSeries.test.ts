import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { dismissSeries, loadDismissedSeries, restoreSeries } from "@/utils/recurring/dismissedSeries";
import { establishSession, getSessionIdentity, invalidateSession } from "@/utils/session";

async function signIn(userId: string) {
  await establishSession(`test-token-${userId}`, { id: userId });
  const { generation } = (await getSessionIdentity())!;
  return { userId, generation };
}

beforeEach(async () => {
  const secrets = new Map<string, string>();
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async (key) => secrets.get(key) ?? null);
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (key, value) => {
    secrets.set(key, value);
  });
  jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async (key) => {
    secrets.delete(key);
  });
  await AsyncStorage.clear();
});

afterEach(async () => {
  await invalidateSession();
  jest.restoreAllMocks();
});

it("keeps concurrent dismissals in encrypted storage for the next Home mount", async () => {
  const owner = await signIn("first");

  await Promise.all([
    dismissSeries(owner, "internet"),
    dismissSeries(owner, "insurance"),
    dismissSeries(owner, "internet"),
  ]);

  expect(await loadDismissedSeries(owner)).toEqual(["internet", "insurance"]);
  const stored = await AsyncStorage.getItem("financial-cache:v1:first:dismissedRecurringSeries");
  expect(stored).not.toBeNull();
  expect(stored).not.toContain("internet");
});

it("prevents a dismissal queued during account switch from writing under either session", async () => {
  const oldOwner = await signIn("first");
  await dismissSeries(oldOwner, "internet");

  const switching = signIn("second");
  const oldDismissal = dismissSeries(oldOwner, "insurance");
  const newOwner = await switching;
  await oldDismissal;

  expect(await loadDismissedSeries(oldOwner)).toEqual([]);
  expect(await loadDismissedSeries(newOwner)).toEqual([]);
  expect(await AsyncStorage.getItem("financial-cache:v1:first:dismissedRecurringSeries")).toBeNull();

  await dismissSeries(newOwner, "rent");
  expect(await loadDismissedSeries(newOwner)).toEqual(["rent"]);
});


it("keeps existing dismissals when a new dismissal cannot read local storage", async () => {
  const owner = await signIn("first");
  await dismissSeries(owner, "internet");
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error("Storage unavailable"));

  await dismissSeries(owner, "rent");

  expect(await loadDismissedSeries(owner)).toEqual(["internet"]);
});

it("persists Undo in order with other dismissals", async () => {
  const owner = await signIn("first");

  await Promise.all([
    dismissSeries(owner, "internet"),
    dismissSeries(owner, "insurance"),
    restoreSeries(owner, "internet"),
  ]);

  expect(await loadDismissedSeries(owner)).toEqual(["insurance"]);
});

it("does not restore a different owner's matching key after a session switch", async () => {
  const oldOwner = await signIn("first");
  const newOwner = await signIn("second");
  await dismissSeries(newOwner, "internet");
  await restoreSeries(oldOwner, "internet");

  expect(await loadDismissedSeries(newOwner)).toEqual(["internet"]);
});


it("reports an encrypted storage write failure without changing the saved keys", async () => {
  const owner = await signIn("first");
  await dismissSeries(owner, "internet");
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("Storage unavailable"));

  await expect(restoreSeries(owner, "internet")).resolves.toBe(false);
  expect(await loadDismissedSeries(owner)).toEqual(["internet"]);
});


it("reports an unavailable read without changing the saved keys during restore", async () => {
  const owner = await signIn("first");
  await dismissSeries(owner, "internet");
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error("Storage unavailable"));

  await expect(restoreSeries(owner, "internet")).resolves.toBe(false);
  expect(await loadDismissedSeries(owner)).toEqual(["internet"]);
});

it("reports browser changes as temporary because the encrypted cache is native-only", async () => {
  jest.replaceProperty(Platform, "OS", "web");
  const owner = await signIn("web-owner");

  await expect(dismissSeries(owner, "rent")).resolves.toBe(false);
  await expect(restoreSeries(owner, "rent")).resolves.toBe(false);
});
