import React from "react";
import renderer, { act } from "react-test-renderer";
import { Provider } from "react-redux";
import { AppState, type AppStateStatus } from "react-native";
import { configureTestStore as configureStore } from "@/testUtils/configureTestStore";
import { plaidAPI } from "@/api/plaid";
import { useBankStatusPolling } from "@/hooks/plaid/useBankStatusPolling";
import plaidReducer from "@/store/slices/plaidSlice";

jest.mock("@/api/plaid", () => ({ plaidAPI: { fetchItems: jest.fn() } }));
jest.mock("@/hooks/plaid/usePlaidHealth", () => ({ needsSyncAttention: () => false }));

const fetchItems = jest.mocked(plaidAPI.fetchItems);
const response = (syncStatus: "QUEUED" | "SUCCEEDED") => ({
  success: true,
  message: "",
  data: {
    items: [{
      id: "bank",
      itemId: "bank",
      institutionName: null,
      createdAt: "2026-12-08",
      status: "ACTIVE" as const,
      syncStatus,
      syncAttempts: null,
      nextSyncAttemptAt: null,
      syncError: false,
      lastSyncedAt: null,
      reauthRequestedAt: null,
    }],
  },
});

function Poller() {
  useBankStatusPolling();
  return null;
}

test("pauses in background, guards in-flight polling, and tears down on logout", async () => {
  jest.useFakeTimers();
  AppState.currentState = "active";
  let appStateListener!: (state: AppStateStatus) => void;
  const remove = jest.fn();
  const subscription = jest.spyOn(AppState, "addEventListener").mockImplementation((_event, listener) => {
    appStateListener = listener;
    return { remove };
  });
  fetchItems.mockClear();
  fetchItems.mockResolvedValueOnce(response("QUEUED"));
  let complete!: (result: ReturnType<typeof response>) => void;
  fetchItems.mockImplementationOnce(() => new Promise((resolve) => { complete = resolve; }));
  fetchItems.mockResolvedValue(response("SUCCEEDED"));
  const store = configureStore({
    reducer: {
      plaid: plaidReducer,
      user: (state = { user: { id: "first" } as { id: string } | null }, action: { type: string }) =>
        action.type === "logout" ? { user: null } : state,
    },
  });
  let tree!: renderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = renderer.create(<Provider store={store}><Poller /></Provider>);
    });
    expect(fetchItems).toHaveBeenCalledTimes(1);
    await act(async () => { jest.advanceTimersByTime(15_000); });
    expect(fetchItems).toHaveBeenCalledTimes(2);
    await act(async () => {
      appStateListener("background");
      complete(response("QUEUED"));
    });
    await act(async () => { jest.advanceTimersByTime(30_000); });
    expect(fetchItems).toHaveBeenCalledTimes(2);
    await act(async () => { appStateListener("active"); });
    expect(fetchItems).toHaveBeenCalledTimes(3);
    await act(async () => { jest.advanceTimersByTime(30_000); });
    expect(fetchItems).toHaveBeenCalledTimes(3);
    act(() => { store.dispatch({ type: "logout" }); });
    await act(async () => {
      appStateListener("background");
      appStateListener("active");
      jest.advanceTimersByTime(30_000);
    });
    expect(fetchItems).toHaveBeenCalledTimes(3);
  } finally {
    act(() => tree?.unmount());
    expect(remove).toHaveBeenCalledTimes(1);
    subscription.mockRestore();
    jest.useRealTimers();
  }
});
