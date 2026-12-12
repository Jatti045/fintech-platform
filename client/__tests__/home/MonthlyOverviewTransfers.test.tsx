import React from "react";
import renderer, { act } from "react-test-renderer";
import MonthlyOverview from "@/components/home/MonthlyOverview";
import { buildDailySpendTotals } from "@/utils/transaction/helpers";
import { TouchableOpacity } from "react-native";
import type { ITransaction } from "@/types/transaction/types";

jest.mock("@/hooks/useRedux", () => ({
  useTheme: () => ({
    THEME: {
      primary: "bar",
      textPrimary: "text",
      success: "success",
      surfaceHover: "bar",
      surface: "surface",
      border: "border",
    },
  }),
}));

function bars(transactions: ITransaction[]) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <MonthlyOverview
        monthlyIncome={1000}
        totalSpent={30}
        monthLabel="March"
        currencyCode="USD"
        isCurrentMonth={false}
        month={2}
        year={2025}
        daily={buildDailySpendTotals(transactions, 2, 2025).map((p) => ({
          day: p.day,
          netSpent: p.total,
        }))}
      />,
    );
  });
  act(() => {
    tree.root
      .findAllByType(TouchableOpacity)
      .find((n) => n.props.accessibilityLabel === "Monthly details")!
      .props.onPress();
  });
  const heights = tree.root
    .findAllByType("View" as any)
    .filter((node) => node.props.testID?.startsWith("daily-bar-"))
    .map((node) => node.props.style[1]);
  act(() => {
    tree.unmount();
  });
  return heights;
}

test("spending trend is unchanged by credit card repayment legs and normal income", () => {
  const purchases = [
    { date: "2025-03-25T12:00:00Z", amount: 10, type: "EXPENSE" },
    { date: "2025-03-26T12:00:00Z", amount: 20, type: "EXPENSE" },
  ] as ITransaction[];
  const ledger = [
    ...purchases,
    {
      date: "2025-03-25T12:00:00Z",
      amount: 500,
      type: "EXPENSE",
      isTransfer: true,
      isCreditCardPayment: true,
    },
    {
      date: "2025-03-27T12:00:00Z",
      amount: 500,
      type: "INCOME",
      isTransfer: true,
      isCreditCardPayment: true,
    },
    { date: "2025-03-28T12:00:00Z", amount: 1000, type: "INCOME" },
  ] as ITransaction[];
  expect(bars(purchases)).toHaveLength(31);
  expect(bars(ledger)).toEqual(bars(purchases));
  expect(ledger).toHaveLength(5);
});

test("midnight UTC expense stays on its reporting day in Toronto", () => {
  const atMidnight = [
    { date: "2025-03-26T00:00:00Z", amount: 20, type: "EXPENSE" },
  ] as ITransaction[];
  const atNoon = [
    { date: "2025-03-26T12:00:00Z", amount: 20, type: "EXPENSE" },
  ] as ITransaction[];
  expect(bars(atMidnight)).toEqual(bars(atNoon));
});

test("a new month plots only elapsed days", () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2025-03-01T12:00:00Z"));
  let tree!: renderer.ReactTestRenderer;
  try {
    act(() => {
      tree = renderer.create(
        <MonthlyOverview
          monthlyIncome={1000}
          totalSpent={30}
          monthLabel="March"
          currencyCode="USD"
          isCurrentMonth
          month={2}
          year={2025}
          daily={[{ day: 1, netSpent: 30 }]}
        />,
      );
    });
    act(() => {
      tree.root
        .findAllByType(TouchableOpacity)
        .find((n) => n.props.accessibilityLabel === "Monthly details")!
        .props.onPress();
    });
    const plotted = tree.root
      .findAllByType("View" as any)
      .filter((node) => node.props.testID?.startsWith("daily-bar-"));
    expect(plotted).toHaveLength(1);
    expect(plotted[0].props.style[1]).toMatchObject({ height: 44, top: 0 });
  } finally {
    act(() => {
      tree?.unmount();
    });
    jest.useRealTimers();
  }
});

test("refund credits reduce the spending trend instead of increasing income", () => {
  const netPurchases = [
    { date: "2025-03-25T12:00:00Z", amount: 60, type: "EXPENSE" },
    { date: "2025-03-26T12:00:00Z", amount: 30, type: "EXPENSE" },
  ] as ITransaction[];
  const ledger = [
    { date: "2025-03-25T12:00:00Z", amount: 100, type: "EXPENSE" },
    { date: "2025-03-25T12:00:00Z", amount: -40, type: "EXPENSE" },
    { date: "2025-03-26T12:00:00Z", amount: 30, type: "EXPENSE" },
  ] as ITransaction[];
  expect(bars(ledger)).toEqual(bars(netPurchases));
});

test("net credit days extend below the spending baseline", () => {
  const result = bars([
    { date: "2025-03-25T12:00:00Z", amount: 100, type: "EXPENSE" },
    { date: "2025-03-26T12:00:00Z", amount: -50, type: "EXPENSE" },
  ] as ITransaction[]);
  expect(result[24]).toMatchObject({ height: 44, top: 0 });
  expect(result[25]).toMatchObject({ height: 22, top: 44 });
});
jest.mock("@/utils/transaction/openSpending", () => ({openSpending: jest.fn()}));
