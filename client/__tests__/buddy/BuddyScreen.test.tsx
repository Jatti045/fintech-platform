import React from "react";
import renderer, { act } from "react-test-renderer";
import BuddyScreen from "@/components/buddy/BuddyScreen";
import { THEME_PALETTES } from "@/constants/ThemePalettes";
import type { BuddyProvider } from "@/features/buddy/types";
import { currentBuddyMonth } from "@/features/buddy/use-buddy";

let enabled = true;
const fetchReport = jest.fn();
const provider: jest.Mocked<BuddyProvider> = {
  connection: jest.fn(), connect: jest.fn(), selectAccount: jest.fn(),
  disconnect: jest.fn(), models: jest.fn(), reply: jest.fn(),
};

jest.mock("react-native", () => ({
  ...jest.requireActual("../../__mocks__/react-native"),
  Pressable: (props: unknown) => require("react").createElement("Pressable", props),
  Linking: { openURL: jest.fn(async () => undefined) },
}));
jest.mock("@/hooks/useRedux", () => ({
  useTheme: () => ({ THEME: THEME_PALETTES.LIGHT }),
  useUser: () => ({ id: "fundleaf-user" }),
}));
jest.mock("@/utils/session", () => ({ sessionGeneration: () => 1 }));
jest.mock("@/features/buddy/native-auth", () => ({ nativeBuddyAuth: {} }));
jest.mock("@/features/buddy/config", () => ({ get isBuddyTabEnabled() { return enabled; } }));
jest.mock("@/features/buddy/chatgpt-provider", () => ({ createChatGptProvider: () => provider }));
jest.mock("@/store/api/apiSlice", () => ({
  api: { useLazyGetFinancialReportQuery: () => [fetchReport] },
}));

let tree: renderer.ReactTestRenderer;
const byLabel = (label: string) => tree.root.findAll(node =>
  typeof node.type === "string" && node.props.accessibilityLabel === label)[0];

beforeEach(() => {
  jest.clearAllMocks();
  enabled = true;
  provider.connection.mockResolvedValue({ status: "connected", accountId: "one", accounts: [] });
  provider.models.mockResolvedValue([{ id: "first", label: "First" }, { id: "second", label: "Second" }]);
  const period = currentBuddyMonth();
  fetchReport.mockReturnValue({ unwrap: async () => ({
    year: period.currentYear, month: period.currentMonth, generatedAt: new Date().toISOString(),
    currency: "CAD", summary: { actualIncome: 50, netSpent: 5 }, categories: [], budgets: [],
  }) });
});

afterEach(() => act(() => tree.unmount()));

it("does not load credentials or models when the direct screen route is disabled", async () => {
  enabled = false;
  await act(async () => { tree = renderer.create(<BuddyScreen />); });
  expect(tree.toJSON()).toBeNull();
  expect(provider.connection).not.toHaveBeenCalled();
});

it("requires consent and a model, then enables withdrawal during a streamed reply", async () => {
  let complete!: () => void;
  provider.reply.mockImplementation(({ onPreview, signal }) => new Promise((resolve) => {
    onPreview?.("Provisional answer");
    complete = () => {
      expect(signal.aborted).toBe(true);
      resolve({ text: "Completed after withdrawal", truncated: false });
    };
  }));
  await act(async () => { tree = renderer.create(<BuddyScreen />); });
  act(() => byLabel("Question for Finance Buddy").props.onChangeText("How much?"));
  expect(byLabel("Send question").props.disabled).toBe(true);
  act(() => byLabel("Share this month’s summary").props.onValueChange(true));
  expect(byLabel("Send question").props.disabled).toBe(true);
  act(() => byLabel("Second").props.onPress());
  expect(byLabel("Send question").props.disabled).toBe(false);
  await act(async () => { byLabel("Send question").props.onPress(); });
  expect(JSON.stringify(tree.toJSON())).toContain("Provisional answer");
  act(() => byLabel("Stop sharing").props.onPress());
  expect(JSON.stringify(tree.toJSON())).not.toContain("Provisional answer");
  await act(async () => { complete(); });
  expect(JSON.stringify(tree.toJSON())).not.toContain("Completed after withdrawal");
});
