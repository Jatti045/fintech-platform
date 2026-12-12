import React from "react";
import renderer, { act } from "react-test-renderer";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { Text, TouchableOpacity } from "react-native";
import themeReducer, { setTheme } from "@/store/slices/themeSlice";
import { homeReport } from "../../test-fixtures/homeReport";
import BudgetOverview from "@/components/home/BudgetOverview";
import MonthlyOverview from "@/components/home/MonthlyOverview";
import RecentTransactions from "@/components/home/RecentTransactions";
import UpcomingBillsCard from "@/components/home/UpcomingBillsCard";
import { formatCurrency } from "@/utils/helper";
import { TransactionType } from "@/types/transaction/types";
import type { IRecurringPayment } from "@/types/recurring/types";

jest.mock("@/hooks/useRedux", () => ({
  ...jest.requireActual("@/hooks/useRedux"),
  useBudgets: () => [],
}));
function mount(element: React.ReactElement, theme = "Light") {
  const store = configureStore({ reducer: { theme: themeReducer } });
  store.dispatch(setTheme(theme));
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<Provider store={store}>{element}</Provider>);
  });
  return tree;
}
function texts(tree: renderer.ReactTestRenderer) {
  return tree.root
    .findAllByType(Text)
    .map((n) =>
      Array.isArray(n.props.children)
        ? n.props.children.join("")
        : String(n.props.children),
    )
    .join(" | ");
}
function button(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root
    .findAllByType(TouchableOpacity)
    .find((n) => n.props.accessibilityLabel === label)!;
}
it.each(["Light", "Dark"])(
  "surfaces exceptions first and keeps unbudgeted spending out of set limits in %s",
  (theme) => {
    const open = jest.fn();
    const [groceries, dining, transportation] = homeReport.budgets;
    const tree = mount(
      <BudgetOverview
        report={{
          ...homeReport,
          summary: { ...homeReport.summary, netSpent: 629.75 },
          budgets: [
            groceries,
            transportation,
            {
              ...groceries,
              id: "shopping",
              category: "Shopping",
              limit: 0,
              spent: 12,
            },
            dining,
          ],
        }}
        onOpenBudgets={open}
      />,
      theme,
    );
    expect(texts(tree)).toContain(
      `${formatCurrency(232.25, "CAD")} left across set limits`,
    );
    expect(texts(tree)).toContain(`Dining · ${formatCurrency(20, "CAD")} over`);
    expect(texts(tree)).toContain(
      `${formatCurrency(12, "CAD")} net spending outside set limits`,
    );
    const progress = tree.root
      .findAllByType("View" as any)
      .find((node) => node.props.accessibilityRole === "progressbar");
    expect(progress?.props.accessibilityValue.now).toBe(73);
    const disclosure = () => button(tree, "Budget category details");
    expect(disclosure().props.accessibilityState.expanded).toBe(false);
    act(() => disclosure().props.onPress());
    expect(disclosure().props.accessibilityState.expanded).toBe(true);
    const details = texts(tree);
    expect(details).toContain(`${formatCurrency(20, "CAD")} over budget`);
    expect(details.indexOf("Dining |")).toBeLessThan(
      details.indexOf("Groceries"),
    );
    expect(details).not.toContain("Shopping");
    act(() => button(tree, "View budgets").props.onPress());
    expect(open).toHaveBeenCalledTimes(1);
    act(() => disclosure().props.onPress());
    expect(disclosure().props.accessibilityState.expanded).toBe(false);
    expect(texts(tree)).not.toContain("over budget");
    act(() => tree.unmount());
  },
);

it("offers one setup action when budgets have no set limit", () => {
  const open = jest.fn();
  const tree = mount(
    <BudgetOverview
      report={{ ...homeReport, budgets: [] }}
      onOpenBudgets={open}
    />,
  );
  expect(button(tree, "Budget category details")).toBeUndefined();
  expect(
    tree.root
      .findAllByType("View" as any)
      .some((node) => node.props.accessibilityRole === "progressbar"),
  ).toBe(false);
  act(() => button(tree, "Set budget limits").props.onPress());
  expect(open).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});

it("shows report net remaining verbatim rather than recomputing an account balance", () => {
  const tree = mount(
    <MonthlyOverview
      monthlyIncome={4200}
      totalSpent={1842.75}
      monthLabel="February 2026"
      currencyCode="CAD"
      isCurrentMonth={false}
      report={{
        ...homeReport,
        summary: { ...homeReport.summary, netRemaining: 2345.67 },
      }}
    />,
  );
  expect(texts(tree)).toContain(formatCurrency(2345.67, "CAD"));
  expect(texts(tree)).not.toContain("balance");
  act(() => {
    tree.unmount();
  });
});
it("distinguishes refunds, expenses, and transfers in recent rows and keeps UTC reporting dates", () => {
  const open = jest.fn();
  const base = {
    month: 1,
    year: 2026,
    category: "Travel",
    amount: 12,
    date: "2026-02-01T00:00:00Z",
    type: TransactionType.EXPENSE,
    baseCurrency: "EUR",
  };
  const tree = mount(
    <RecentTransactions
      currencyCode="CAD"
      onSeeAll={open}
      transactions={[
        { ...base, id: "refund", name: "Refund", amount: -12 },
        { ...base, id: "expense", name: "Train" },
        { ...base, id: "transfer", name: "Between accounts", isTransfer: true },
      ]}
    />,
  );
  const output = texts(tree);
  expect(output).toContain(`+${formatCurrency(12, "EUR")}`);
  expect(output).toContain(`−${formatCurrency(12, "EUR")}`);
  expect(output).toContain("Transfer");
  expect(output).toContain("Feb 1");
  act(() => {
    button(tree, "See all transactions").props.onPress();
  });
  expect(open).toHaveBeenCalled();
  act(() => {
    tree.unmount();
  });
});
it("separates loading and failure from empty transactions and wires retry", () => {
  const retry = jest.fn();
  const tree = mount(
    <RecentTransactions
      transactions={[]}
      currencyCode="CAD"
      error
      onRetry={retry}
    />,
  );
  expect(texts(tree)).toContain("could not be refreshed");
  expect(texts(tree)).not.toContain("No transactions");
  expect(texts(tree)).not.toContain(formatCurrency(0, "CAD"));
  act(() => {
    button(tree, "Retry: Transactions could not be refreshed.").props.onPress();
  });
  expect(retry).toHaveBeenCalled();
  act(() => {
    tree.unmount();
  });
  const pending = mount(
    <RecentTransactions transactions={[]} currencyCode="CAD" loading />,
  );
  expect(texts(pending)).toContain("Loading transactions");
  expect(texts(pending)).not.toContain("No transactions");
  act(() => {
    pending.unmount();
  });
});
it("expands bill evidence, formats its own currency, and dismisses the selected series", () => {
  const dismiss = jest.fn();
  const bill: IRecurringPayment = {
    seriesKey: "test-series",
    name: "Membership",
    expectedAmount: 18,
    currency: "EUR",
    cadence: "MONTHLY",
    intervalDays: 30,
    usualDayOfMonth: 2,
    nextExpectedDate: "2026-03-02T00:00:00Z",
    lastOccurredDate: "2026-02-02T00:00:00Z",
    occurrences: 4,
    confidence: "MEDIUM",
    amountChange: { previousAmount: 16, currentAmount: 18 },
    matchedTransactions: [],
  };
  const tree = mount(
    <UpcomingBillsCard bills={[bill]} currencyCode="CAD" onDismiss={dismiss} />,
  );
  expect(texts(tree)).toContain(`~${formatCurrency(18, "EUR")}`);
  expect(texts(tree)).toContain(`was ${formatCurrency(16, "EUR")}`);
  act(() => {
    button(
      tree,
      `Bill Membership, ~${formatCurrency(18, "EUR")}`,
    ).props.onPress();
  });
  expect(texts(tree)).toContain("Based on 4 occurrences");
  act(() => {
    button(tree, "Dismiss Membership").props.onPress();
  });
  expect(dismiss).toHaveBeenCalledWith("test-series");
  act(() => {
    tree.unmount();
  });
});

it("keeps all upcoming bills reachable from the compact preview", () => {
  const bills = ["Internet", "Electricity", "Membership"].map(
    (name, index) => ({
      seriesKey: name,
      name,
      expectedAmount: 20 + index,
      currency: "CAD",
      cadence: "MONTHLY",
      intervalDays: 30,
      nextExpectedDate: "2026-03-12T12:00:00Z",
      lastOccurredDate: "2026-02-12T12:00:00Z",
      occurrences: 4,
      confidence: "HIGH",
      usualDayOfMonth: 12,
      amountChange: null,
      matchedTransactions: [],
    }),
  ) as IRecurringPayment[];
  const tree = mount(
    <UpcomingBillsCard
      bills={bills}
      currencyCode="CAD"
      onDismiss={jest.fn()}
    />,
  );
  expect(texts(tree)).not.toContain("Membership");
  act(() => {
    button(tree, "See all upcoming bills").props.onPress();
  });
  expect(texts(tree)).toContain("Membership");
  act(() => {
    button(tree, "Show fewer upcoming bills").props.onPress();
  });
  expect(texts(tree)).not.toContain("Membership");
  act(() => tree.unmount());
});

it("leads with what is left and keeps the cash-flow selection independent of details", () => {
  const tree = mount(
    <MonthlyOverview
      monthlyIncome={4200}
      totalSpent={1892.48}
      monthLabel="November 2026"
      currencyCode="CAD"
      isCurrentMonth
      daily={[{ day: 1, netSpent: 1892.48 }]}
    />,
  );
  const spent = `Net spending, ${formatCurrency(1892.48, "CAD")}`;
  const left = `Recorded income, ${formatCurrency(4200, "CAD")}`;
  expect(texts(tree)).toContain(
    `Left after spending | CAD | ${formatCurrency(2307.52, "CAD")}`,
  );
  expect(button(tree, left).props.accessibilityState.selected).toBe(true);
  act(() => button(tree, spent).props.onPress());
  expect(button(tree, spent).props.accessibilityState.selected).toBe(true);
  expect(button(tree, left).props.accessibilityState.selected).toBe(false);
  expect(texts(tree)).toContain("45% of recorded income spent");
  act(() => button(tree, "Monthly details").props.onPress());
  expect(texts(tree)).toContain("Daily net spending");
  expect(button(tree, spent).props.accessibilityState.selected).toBe(true);
  act(() => tree.unmount());
});

it.each([
  [500, 600, "Over recorded income", 100],
  [500, -50, "Left after spending", 550],
  [0, -25, "Net credits this month", 25],
  [0, 600, "Net spending this month", 600],
])(
  "labels atypical cash flow totals (%s income, %s spent)",
  (income, spent, label, total) => {
    const tree = mount(
      <MonthlyOverview
        monthlyIncome={income}
        totalSpent={spent}
        monthLabel="November 2026"
        currencyCode="CAD"
        isCurrentMonth
      />,
      "Dark",
    );
    expect(texts(tree)).toContain(
      `${label} | CAD | ${formatCurrency(total, "CAD")}`,
    );
    if (!income) expect(texts(tree)).toContain("No income recorded or planned");
    act(() => tree.unmount());
  },
);
jest.mock("@/utils/transaction/openSpending", () => ({openSpending: jest.fn()}));
