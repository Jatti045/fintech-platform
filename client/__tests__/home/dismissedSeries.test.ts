import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { dismissSeries, loadDismissedSeries } from "@/utils/recurring/dismissedSeries";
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
