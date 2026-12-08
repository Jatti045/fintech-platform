import React from "react";
import renderer, { act } from "react-test-renderer";
import { Provider } from "react-redux";
import { router } from "expo-router";
import { TouchableOpacity, Text } from "react-native";
import { configureTestStore as configureStore } from "@/testUtils/configureTestStore";
import themeReducer from "@/store/slices/themeSlice";
import BankImportProgress from "@/components/transaction/BankImportProgress";
import type { PlaidState } from "@/store/slices/plaidSlice";
import type { IPlaidItem } from "@/types/plaid/types";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));

const item = (id: string, syncStatus: IPlaidItem["syncStatus"]) => ({
  id,
  syncStatus,
  status: "ACTIVE" as const,
});
type TestState = {
  items: ReturnType<typeof item>[];
  ledgerRefresh: PlaidState["ledgerRefresh"];
};
const mount = ({ items, ledgerRefresh }: TestState, ledgerReady = false, ledgerError = false) => {
  const store = configureStore({
    reducer: {
      theme: themeReducer,
      plaid: () => ({ items, syncingItemIds: [], ledgerRefresh }),
    },
  });
  const onRefresh = jest.fn(async () => {});
  let tree!: renderer.ReactTestRenderer;
  const element = (ready: boolean) => (
    <Provider store={store}>
      <BankImportProgress ledgerReady={ready} ledgerError={ledgerError} onRefresh={onRefresh} />
    </Provider>
  );
  act(() => { tree = renderer.create(element(ledgerReady)); });
  const text = () => tree.root.findAllByType(Text).map((node) => node.props.children).join(" ");
  return { tree, element, text, onRefresh };
};

test("communicates queued, importing and failed connections together", () => {
  const { tree, text } = mount({
    items: [item("a", "QUEUED"), item("b", "SYNCING"), item("c", "SYNCING"), item("d", "FAILED")],
    ledgerRefresh: null,
  });
  expect(text()).toContain("Importing transactions from 2 banks.");
  expect(text()).toContain("Import queued for 1 bank.");
  expect(text()).toContain("Check 1 bank in Profile");
  act(() => tree.root.findByType(TouchableOpacity).props.onPress());
  expect(router.navigate).toHaveBeenCalledWith("/(tabs)/profile");
  act(() => tree.unmount());
});

test("announces completion only once the active ledger data is ready", () => {
  const { tree, text, element } = mount({
    items: [item("a", "SUCCEEDED")],
    ledgerRefresh: { requestId: "import", status: "updated" },
  });
  expect(tree.toJSON()).toBeNull();
  act(() => tree.update(element(true)));
  expect(text()).toContain("Bank transactions updated.");
  act(() => tree.unmount());
});

test("explains how to retry a failed ledger refresh", () => {
  const { tree, text, onRefresh } = mount({
    items: [item("a", "SUCCEEDED")],
    ledgerRefresh: { requestId: "import", status: "failed" },
  }, false, true);
  expect(text()).toContain("Import finished. Refresh transactions");
  act(() => tree.root.findByType(TouchableOpacity).props.onPress());
  expect(onRefresh).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});

test("does not show an old success after all banks are disconnected", () => {
  const { tree } = mount({ items: [], ledgerRefresh: { requestId: "import", status: "updated" } }, true);
  expect(tree.toJSON()).toBeNull();
  act(() => tree.unmount());
});
