import React from "react";
import renderer from "react-test-renderer";
import { useDismissedBills } from "@/hooks/home/useDismissedBills";
import { dismissSeries, loadDismissedSeries } from "@/utils/recurring/dismissedSeries";
import { sessionGeneration } from "@/utils/session";

jest.mock("@/utils/recurring/dismissedSeries", () => ({
  dismissSeries: jest.fn(),
  loadDismissedSeries: jest.fn(),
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
  jest.mocked(dismissSeries).mockResolvedValue(undefined);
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
  renderer.act(() => { oldDismiss("first-optimistic"); });
  expect(current.dismissedKeys).toEqual(["first-optimistic"]);

  jest.mocked(sessionGeneration).mockReturnValue(2);
  renderer.act(() => tree.update(<Harness userId="second" />));
  expect(current.dismissedKeys).toEqual([]);
  await renderer.act(async () => {
    oldDismiss("stale-gesture");
    finishOldHydration(["first-persisted"]);
  });

  expect(current.dismissedKeys).toEqual(["second-only"]);
  expect(dismissSeries).toHaveBeenCalledTimes(1);
  renderer.act(() => tree.unmount());
});
