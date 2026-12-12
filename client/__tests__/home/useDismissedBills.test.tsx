import React from "react";
import renderer from "react-test-renderer";
import { useDismissedBills } from "@/hooks/home/useDismissedBills";
import { dismissSeries, loadDismissedSeries, restoreSeries } from "@/utils/recurring/dismissedSeries";
import { sessionGeneration } from "@/utils/session";

jest.mock("@/utils/recurring/dismissedSeries", () => ({
  dismissSeries: jest.fn(),
  loadDismissedSeries: jest.fn(),
  restoreSeries: jest.fn(),
}));
jest.mock("@/utils/session", () => ({ sessionGeneration: jest.fn() }));

let current: ReturnType<typeof useDismissedBills>;
function Harness({ userId }: { userId: string }) {
  current = useDismissedBills(userId);
  return null;
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(sessionGeneration).mockReturnValue(1);
  jest.mocked(dismissSeries).mockResolvedValue(true);
  jest.mocked(restoreSeries).mockResolvedValue(true);
});

it("merges delayed hydration with multiple optimistic dismissals", async () => {
  let finishHydration!: (keys: string[]) => void;
  jest.mocked(loadDismissedSeries).mockReturnValue(
    new Promise((resolve) => { finishHydration = resolve; }),
  );
  let tree!: renderer.ReactTestRenderer;
  renderer.act(() => { tree = renderer.create(<Harness userId="first" />); });
  renderer.act(() => {
    current.handleDismissBill("internet");
    current.handleDismissBill("rent");
  });
  expect(current.dismissedKeys).toEqual(["internet", "rent"]);

  await renderer.act(async () => { finishHydration(["insurance"]); });
  expect(current.dismissedKeys).toEqual(["insurance", "internet", "rent"]);
  renderer.act(() => tree.unmount());
});

it("drops old hydration and gestures when the account generation changes", async () => {
  let finishOldHydration!: (keys: string[]) => void;
  jest.mocked(loadDismissedSeries)
    .mockReturnValueOnce(new Promise((resolve) => { finishOldHydration = resolve; }))
    .mockResolvedValueOnce(["second-only"]);
  let tree!: renderer.ReactTestRenderer;
  renderer.act(() => { tree = renderer.create(<Harness userId="first" />); });
  const oldDismiss = current.handleDismissBill;
  const oldRestore = current.handleRestoreBill;
  renderer.act(() => { oldDismiss("first-optimistic"); });
  expect(current.dismissedKeys).toEqual(["first-optimistic"]);

  jest.mocked(sessionGeneration).mockReturnValue(2);
  renderer.act(() => tree.update(<Harness userId="second" />));
  expect(current.dismissedKeys).toEqual([]);
  await renderer.act(async () => {
    oldDismiss("stale-gesture");
    oldRestore("first-persisted");
    finishOldHydration(["first-persisted"]);
  });

  expect(current.dismissedKeys).toEqual(["second-only"]);
  expect(dismissSeries).toHaveBeenCalledTimes(1);
  expect(restoreSeries).not.toHaveBeenCalled();
  renderer.act(() => tree.unmount());
});

it("keeps an immediate Undo when a delayed read returns the hidden key", async () => {
  let finishHydration!: (keys: string[]) => void;
  jest.mocked(loadDismissedSeries).mockReturnValue(
    new Promise((resolve) => { finishHydration = resolve; }),
  );
  let tree!: renderer.ReactTestRenderer;
  renderer.act(() => { tree = renderer.create(<Harness userId="first" />); });

  renderer.act(() => { current.handleDismissBill("rent"); });
  expect(current.dismissedKeys).toEqual(["rent"]);
  expect(current.latestChange).toEqual({ key: "rent", dismissed: true, status: "pending" });

  renderer.act(() => { current.handleRestoreBill("rent"); });
  await renderer.act(async () => { finishHydration(["rent", "insurance"]); });
  expect(current.dismissedKeys).toEqual(["insurance"]);
  expect(current.latestChange).toEqual({ key: "rent", dismissed: false, status: "saved" });
  expect(restoreSeries).toHaveBeenCalledWith({ userId: "first", generation: 1 }, "rent");
  renderer.act(() => tree.unmount());
});

it("marks an unsaved restore as temporary while preserving the current view", async () => {
  jest.mocked(loadDismissedSeries).mockResolvedValue(["rent"]);
  jest.mocked(restoreSeries).mockResolvedValue(false);
  let tree!: renderer.ReactTestRenderer;
  await renderer.act(async () => { tree = renderer.create(<Harness userId="first" />); });

  await renderer.act(async () => { current.handleRestoreBill("rent"); });

  expect(current.dismissedKeys).toEqual([]);
  expect(current.latestChange).toEqual({ key: "rent", dismissed: false, status: "temporary" });
  renderer.act(() => tree.unmount());
});
