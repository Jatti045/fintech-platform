/**
 * Index (Home tab) integration tests.
 *
 * Verifies the refactored screen composition: homepage sections render,
 * month navigation + refresh are wired, and settings navigation is preserved.
 */

/// <reference types="jest" />

import React from "react";
import MonthPicker from "@/components/calendar/MonthPicker";
import renderer from "react-test-renderer";
import { Provider } from "react-redux";
import { configureTestStore as configureStore } from "@/testUtils/configureTestStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AlertProvider } from "@/utils/themedAlert";
import transactionApi from "@/api/transaction";
import financialSummaryApi from "@/api/financialSummary";
import budgetApi from "@/api/budget";
import recurringApi from "@/api/recurring";
import Index from "@/app/(tabs)/index";
import api from "@/store/api/apiSlice";
import userReducer, { loadUserFromStorage } from "@/store/slices/userSlice";
import { establishSession, invalidateSession } from "@/utils/session";
import type { IUser } from "@/types/user/types";
import calendarReducer, { setMonthYear } from "@/store/slices/calendarSlice";
import themeReducer from "@/store/slices/themeSlice";
import { ScrollView, Text, TouchableOpacity } from "react-native";
import { TransactionType } from "@/types/transaction/types";
import type { ITransaction } from "@/types/transaction/types";
import type { IFinancialSummary } from "@/types/financialSummary/types";
import type { IBudget } from "@/types/budget/types";

const textMock = Text as unknown as jest.Mock;
const touchableOpacityMock = TouchableOpacity as unknown as jest.Mock;

jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
    back: jest.fn(),
  },
}));

jest.mock("@/api/transaction", () => ({
  __esModule: true,
  default: { fetchAll: jest.fn() },
}));

jest.mock("@/api/financialSummary", () => {
  const fetchSummary = jest.fn();
  return {
    __esModule: true,
    default: {
      fetchSummary,
      fetchReport: jest.fn(async (args) => {
        const result = await fetchSummary(args);
        return {
          success: true,
          data: {
            year: args.currentYear,
            month: args.currentMonth,
            currency: "USD",
            generatedAt: new Date().toISOString(),
            incomeBasis: "ACTUAL",
            expectedIncomeConfigured: true,
            transactionCount: result.transactionCount ?? 1,
            summary: result.data,
            daily: [],
            categories: [],
            budgets: [],
            previousPeriod: {},
          },
        };
      }),
    },
  };
});

jest.mock("@/api/budget", () => ({
  __esModule: true,
  default: {
    fetchAll: jest.fn(),
    fetchSuggestions: jest.fn(),
    applySuggestions: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock("@/api/recurring", () => ({
  __esModule: true,
  default: {
    fetchUpcoming: jest.fn(),
  },
}));

jest.mock("@/utils/currencyConverter", () => ({
  convertCurrency: jest.fn(async (amount: number) => amount),
  getExchangeRate: jest.fn(),
  clearRatesCache: jest.fn(),
}));

const mockedTxFetch = transactionApi.fetchAll as jest.Mock;
const mockedSummaryFetch = financialSummaryApi.fetchSummary as jest.Mock;
const mockedBudgetFetch = budgetApi.fetchAll as jest.Mock;
const mockedSuggestionsFetch = budgetApi.fetchSuggestions as jest.Mock;
const mockedRecurringFetch = recurringApi.fetchUpcoming as jest.Mock;

const makeTx = (overrides: Partial<ITransaction> = {}): ITransaction => ({
  id: "t-1",
  name: "Groceries run",
  month: 1,
  year: 2026,
  category: "Food",
  amount: 42,
  date: "2026-02-01T00:00:00.000Z",
  type: TransactionType.EXPENSE,
  ...overrides,
});

const makeBudget = (overrides: Partial<IBudget> = {}): IBudget => ({
  id: "b-1",
  date: new Date("2026-02-01"),
  category: "Food",
  limit: 500,
  spent: 100,
  userId: "user-1",
  createdAt: "2026-02-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
  ...overrides,
});

const makeSummary = (
  overrides: Partial<IFinancialSummary> = {},
): IFinancialSummary => ({
  totalAmount: 100,
  monthlyIncome: 5000,
  expectedIncome: 5000,
  actualIncome: 5000,
  netSpent: 100,
  netRemaining: 4900,
  spentPercentageOfIncome: 2,
  ...overrides,
});

function makeStore() {
  return configureStore({
    reducer: {
      user: userReducer,
      calendar: calendarReducer,
      theme: themeReducer,
      [api.reducerPath]: api.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(api.middleware),
    // Observe settled requests directly instead of relying on RTK’s frame timer.
    enhancers: (getDefaultEnhancers) =>
      getDefaultEnhancers({ autoBatch: false }),
  });
}

async function setup(options?: {
  withBudgets?: boolean;
  historical?: boolean;
  user?: IUser;
  empty?: boolean;
}) {
  const store = makeStore();
  if (options?.user) {
    store.dispatch(loadUserFromStorage.fulfilled(
      { user: options.user, token: "synthetic-home-token" },
      "home-test",
      undefined,
    ));
  }
  const now = new Date();
  store.dispatch(
    setMonthYear(
      options?.historical
        ? { month: 1, year: 2026 }
        : { month: now.getUTCMonth(), year: now.getUTCFullYear() },
    ),
  );

  mockedTxFetch.mockResolvedValue({
    data: { transaction: options?.empty ? [] : [makeTx()] },
  });
  mockedSummaryFetch.mockResolvedValue({
    data: makeSummary(options?.empty ? { monthlyIncome: 0 } : {}),
    transactionCount: options?.empty ? 0 : 1,
  });
  mockedBudgetFetch.mockResolvedValue({
    data: options?.withBudgets ? [makeBudget()] : [],
  });

  let tree!: renderer.ReactTestRenderer;
  renderer.act(() => {
    tree = renderer.create(
      <Provider store={store}>
        <AlertProvider>
          <Index />
        </AlertProvider>
      </Provider>,
    );
  });

  // Let the initial fetch + display + conversion effects settle.
  await renderer.act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  return { tree, store };
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function lastProps(
  mock: jest.Mock,
  matcher: (props: Record<string, unknown>) => boolean,
): Record<string, any> | undefined {
  const calls = mock.mock.calls;
  for (let i = calls.length - 1; i >= 0; i--) {
    const props = calls[i]?.[0];
    if (props && matcher(props)) return props;
  }
  return undefined;
}

function renderedText(matches: string) {
  return textMock.mock.calls.some((call) => {
    const children = call[0]?.children;
    const text = Array.isArray(children)
      ? children.join("")
      : String(children ?? "");
    return text.includes(matches);
  });
}

const refreshControlProps = () => {
  const scrollViewProps = (ScrollView as unknown as jest.Mock).mock.calls.at(
    -1,
  )?.[0];
  return scrollViewProps?.refreshControl?.props as
    | { onRefresh: () => void; refreshing: boolean }
    | undefined;
};

beforeEach(async () => {
  await AsyncStorage.clear();
  mockedTxFetch.mockReset();
  mockedSummaryFetch.mockReset();
  mockedBudgetFetch.mockReset();
  mockedSuggestionsFetch.mockReset();
  mockedRecurringFetch.mockReset();
  mockedRecurringFetch.mockResolvedValue({
    success: true,
    data: { recurringPayments: [] },
  });
  mockedSuggestionsFetch.mockResolvedValue({
    data: { year: 2026, month: 1, suggestions: [] },
  });
  textMock.mockClear();
  touchableOpacityMock.mockClear();
});

describe("Index", () => {
  it("keeps the dashboard usable when bills fail and retries them independently", async () => {
    mockedRecurringFetch.mockRejectedValue(new Error("offline"));
    await setup();
    expect(renderedText("Left after spending")).toBe(true);
    expect(renderedText("Upcoming bills could not be refreshed.")).toBe(true);
    mockedRecurringFetch.mockResolvedValue({
      success: true,
      data: { recurringPayments: [] },
    });
    await renderer.act(async () => {
      lastProps(
        touchableOpacityMock,
        (p) =>
          p.accessibilityLabel ===
          "Retry: Upcoming bills could not be refreshed.",
      )!.onPress();
      await flush();
    });
    expect(mockedRecurringFetch).toHaveBeenCalledTimes(2);
  });

  it("opens Budgets and Transactions through dashboard actions", async () => {
    const { router } = require("expo-router");
    await setup();
    for (const [label, route] of [
      ["Set budget limits", "/(tabs)/budget"],
      ["See all transactions", "/(tabs)/transaction"],
    ]) {
      renderer.act(() => {
        lastProps(
          touchableOpacityMock,
          (p) => p.accessibilityLabel === label,
        )!.onPress();
      });
      expect(router.push).toHaveBeenCalledWith(route);
    }
  });

  it("renders the homepage sections", async () => {
    await setup({ withBudgets: true });

    expect(renderedText("Left after spending")).toBe(true);
    expect(renderedText("Recent Transactions")).toBe(true);
    expect(renderedText("Monthly budget")).toBe(true);
    expect(renderedText("Upcoming Bills")).toBe(true);
    expect(renderedText("Quick actions")).toBe(false);
    expect(renderedText("Quick Actions")).toBe(false);
    expect(
      lastProps(
        touchableOpacityMock,
        (props) => props.accessibilityLabel === "New Transaction",
      ),
    ).toBeUndefined();
    expect(
      lastProps(
        touchableOpacityMock,
        (props) => props.accessibilityLabel === "New Budget",
      ),
    ).toBeUndefined();
  });

  it("opens the selected transaction in place and keeps the ledger link separate", async () => {
    const { router } = require("expo-router");
    router.push.mockClear();
    const { tree } = await setup();
    renderer.act(() => {
      lastProps(touchableOpacityMock, (props) =>
        String(props.accessibilityLabel).startsWith("Groceries run,"),
      )!.onPress();
    });
    expect(renderedText("Transaction details")).toBe(true);
    expect(renderedText("Expense")).toBe(true);
    expect(router.push).not.toHaveBeenCalled();
    renderer.act(() => tree.unmount());
  });

  it("keeps upcoming bills out of historical periods", async () => {
    await setup({ historical: true });
    expect(renderedText("Left after spending")).toBe(true);
    expect(renderedText("Upcoming Bills")).toBe(false);
    expect(renderedText("Next estimated bill")).toBe(false);
  });

  it("wires the shared month picker to the calendar", async () => {
    const { tree, store } = await setup();
    renderer.act(() => {
      lastProps(touchableOpacityMock, (props) =>
        String(props.accessibilityLabel).startsWith("Select month,"),
      )!.onPress();
    });
    renderer.act(() =>
      tree.root
        .findByType(MonthPicker)
        .props.onChange({ month: 0, year: 2026 }),
    );
    expect(store.getState().calendar).toMatchObject({ month: 0, year: 2026 });
  });

  it("reopens the shared picker synchronized with programmatic changes", async () => {
    const { tree, store } = await setup({ historical: true });
    const open = () =>
      tree.root
        .findAllByType(TouchableOpacity)
        .find((node) =>
          String(node.props.accessibilityLabel).startsWith("Select month,"),
        )!;
    const done = () =>
      tree.root
        .findAllByType(TouchableOpacity)
        .find(
          (node) => node.props.accessibilityLabel === "Done selecting month",
        )!;
    renderer.act(() => open().props.onPress());
    expect(tree.root.findByType(MonthPicker).props.value).toEqual({
      month: 1,
      year: 2026,
    });
    renderer.act(() => done().props.onPress());
    expect(tree.root.findAllByType(MonthPicker)).toHaveLength(0);
    renderer.act(() => {
      store.dispatch(setMonthYear({ month: 11, year: 2025 }));
    });
    renderer.act(() => open().props.onPress());
    expect(tree.root.findByType(MonthPicker).props.value).toEqual({
      month: 11,
      year: 2025,
    });
  });

  it("refreshes the homepage data on pull-to-refresh", async () => {
    await setup();
    mockedTxFetch.mockClear();

    const refresh = refreshControlProps();
    expect(refresh).toBeDefined();

    await renderer.act(async () => {
      await refresh!.onRefresh();
      await flush();
    });

    expect(mockedTxFetch).toHaveBeenCalledTimes(1);
    expect(mockedRecurringFetch).toHaveBeenCalledTimes(2);
  });

  it("lets users Undo and reopen saved hidden bills after returning to Home", async () => {
    const user = { id: "bill-owner", username: "Bill owner", email: "bills@example.com" };
    await establishSession("synthetic-home-token", user);
    mockedRecurringFetch.mockResolvedValue({
      success: true,
      data: { recurringPayments: [{
        seriesKey: "INTERNET",
        name: "Internet",
        expectedAmount: 55,
        currency: "USD",
        cadence: "MONTHLY",
        nextExpectedDate: "2027-01-01T00:00:00Z",
        lastOccurredDate: "2026-12-01T00:00:00Z",
        occurrences: 4,
        confidence: "HIGH",
      }] },
    });

    const button = (label: string) => lastProps(
      touchableOpacityMock,
      (props) => String(props.accessibilityLabel).startsWith(label),
    );
    const hideInternet = async () => {
      renderer.act(() => button("Bill Internet,")!.onPress());
      await renderer.act(async () => {
        button("Dismiss Internet")!.onPress();
        await flush();
      });
    };

    let { tree } = await setup({ user });
    try {
      await hideInternet();
      expect(renderedText("Internet hidden.")).toBe(true);
      await renderer.act(async () => {
        button("Undo hiding Internet")!.onPress();
        await flush();
      });
      expect(renderedText("Internet restored.")).toBe(true);
      await hideInternet();
      renderer.act(() => tree.unmount());

      mockedRecurringFetch.mockResolvedValue({
        success: true,
        data: { recurringPayments: [] },
      });
      touchableOpacityMock.mockClear();
      ({ tree } = await setup({ user, empty: true }));

      renderer.act(() => button("Hidden bills, 1")!.onPress());
      await renderer.act(async () => {
        button("Restore INTERNET")!.onPress();
        await flush();
      });
      expect(renderedText("INTERNET restored.")).toBe(true);
    } finally {
      renderer.act(() => tree.unmount());
      await invalidateSession();
    }
  });

  it("removes Home help controls and keeps only settings in the header", async () => {
    await setup();
    expect(
      lastProps(
        touchableOpacityMock,
        (props) => props.accessibilityLabel === "Help and usage",
      ),
    ).toBeUndefined();
    expect(renderedText("Help & Usage")).toBe(false);
    expect(
      lastProps(
        touchableOpacityMock,
        (props) => props.accessibilityLabel === "Profile settings",
      ),
    ).toBeDefined();
  });

  it("navigates to Profile when Settings is pressed in the header", async () => {
    const { router } = require("expo-router");
    await setup();

    const settings = lastProps(
      touchableOpacityMock,
      (props) => props.accessibilityLabel === "Profile settings",
    );
    renderer.act(() => {
      settings!.onPress();
    });

    expect(router.push).toHaveBeenCalledWith("/(tabs)/profile");
  });
});
