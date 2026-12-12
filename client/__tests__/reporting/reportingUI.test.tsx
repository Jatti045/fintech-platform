import React from "react";
import { TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import MonthlyOverview from "@/components/home/MonthlyOverview";
import BudgetContent from "@/components/budget/BudgetContent";
import MonthlyIncome from "@/components/profile/MonthlyIncome";
import { formatCurrency } from "@/utils/helper";
import type { IFinancialReport } from "@/types/financialSummary/types";

const report: IFinancialReport = {
  year: 2026,
  month: 1,
  currency: "USD",
  generatedAt: "2026-02-20T12:00:00Z",
  incomeBasis: "EXPECTED",
  expectedIncomeConfigured: true,
  transactionCount: 26,
  grossExpenses: 650,
  expenseCredits: 50,
  summary: {
    totalAmount: 600,
    monthlyIncome: 0,
    expectedIncome: 0,
    actualIncome: 0,
    netSpent: 600,
    netRemaining: -600,
    spentPercentageOfIncome: 0,
  },
  daily: [{ day: 20, grossExpenses: 650, expenseCredits: 50, netSpent: 600 }],
  categories: [],
  budgets: [
    {
      id: "food",
      category: "Food",
      limit: 100,
      spent: 200,
      remaining: -100,
      utilizationPercentage: 200,
      autoCreated: false,
      userId: "u",
      date: "2026-02-01T00:00:00Z",
      createdAt: "2026-02-01T00:00:00Z",
      updatedAt: "2026-02-01T00:00:00Z",
    },
    {
      id: "rent",
      category: "Rent",
      limit: 200,
      spent: 400,
      remaining: -200,
      utilizationPercentage: 200,
      autoCreated: false,
      userId: "u",
      date: "2026-02-01T00:00:00Z",
      createdAt: "2026-02-01T00:00:00Z",
      updatedAt: "2026-02-01T00:00:00Z",
    },
  ],
  previousPeriod: {
    year: 2026,
    month: 0,
    actualIncome: 0,
    netSpent: 0,
    actualIncomeChange: 0,
    netSpentChange: 600,
    incomeChangePercentage: null,
    spendingChangePercentage: null,
  },
};
let reporting: any;
jest.mock("@/hooks/reporting/useFinancialReport", () => ({
  useFinancialReport: () => reporting,
}));
jest.mock("@/hooks/useRedux", () => ({
  useTheme: () => ({ THEME: new Proxy({}, { get: () => "#123456" }) }),
}));
function mount(element: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(element);
  });
  return tree;
}
function texts(tree: renderer.ReactTestRenderer) {
  return tree.root
    .findAllByType("Text" as any)
    .map((n) =>
      Array.isArray(n.props.children)
        ? n.props.children.join("")
        : String(n.props.children),
    )
    .join(" | ");
}
const props: React.ComponentProps<typeof BudgetContent> = {
  get reporting() { return reporting; },
  searchQuery: "",
  refreshing: false,
  onSearchChange: jest.fn(),
  onToggle: jest.fn(),
  onEdit: jest.fn(),
  onDelete: jest.fn(),
  onSetLimit: jest.fn(),
  onSetup: jest.fn(),
};
beforeEach(() => {
  reporting = {
    report,
    isFetching: false,
    stale: false,
    error: undefined,
    refetch: jest.fn(),
  };
});
const budgetSummaries = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(
    (node) => typeof node.props.report?.summary?.netSpent === "number",
  );

test("budget search changes matching rows and subtotals while keeping the month summary", () => {
  const tree = mount(<BudgetContent {...props} />);
  expect(budgetSummaries(tree)[0].props.report.summary.netSpent).toBe(600);
  expect(texts(tree)).not.toContain("Income context");
  act(() => tree.update(<BudgetContent {...props} searchQuery="Food" />));
  expect(budgetSummaries(tree)[0].props.report.summary.netSpent).toBe(600);
  expect(budgetSummaries(tree)[0].props.report.budgets).toHaveLength(2);
  expect(texts(tree)).toContain("1 match");
  act(() => tree.update(<BudgetContent {...props} searchQuery="No match" />));
  expect(budgetSummaries(tree)[0].props.report.summary.netSpent).toBe(600);
  expect(texts(tree)).toContain("No budgets match");
  expect(texts(tree)).not.toContain("0 matches");
  act(() => tree.unmount());
});

test("default list shows all overspent categories before categories on track", () => {
  const template = report.budgets[0];
  const regular = {
    ...template,
    id: "ok",
    category: "Healthy category",
    limit: 100,
    spent: 25,
    remaining: 75,
    utilizationPercentage: 25,
  };
  const over = Array.from({ length: 7 }, (_, i) => ({
    ...template,
    id: `over-${i}`,
    category: `Over category ${i}`,
    limit: 100,
    spent: 101 + i,
    remaining: -1 - i,
    utilizationPercentage: 101 + i,
  }));
  reporting.report = { ...report, budgets: [regular, ...over] };
  const tree = mount(<BudgetContent {...props} />);
  const content = texts(tree);
  expect(content).toContain("Needs attention");
  over.forEach(({ category }) => expect(content).toContain(category));
  expect(content.indexOf("Over category 6")).toBeLessThan(
    content.indexOf("Over category 0"),
  );
  expect(content).not.toContain("Healthy category");
  act(() => tree.unmount());
});

test("a month with spending and zero budget rows keeps a spending summary and one setup action", () => {
  reporting.report = { ...report, budgets: [] };
  const tree = mount(<BudgetContent {...props} />);
  expect(texts(tree)).toContain("Monthly net spending");
  expect(texts(tree)).toContain(formatCurrency(600, "USD"));
  expect(texts(tree)).not.toContain("No budgets yet");
  const setup = tree.root
    .findAllByType(TouchableOpacity)
    .filter((n) => n.props.accessibilityLabel === "Set up my month");
  expect(setup).toHaveLength(1);
  act(() => tree.unmount());
});

test("an idle stale report shows its timestamp without an active loading message", () => {
  reporting.stale = true;
  const tree = mount(<BudgetContent {...props} />);
  expect(texts(tree)).toContain("Report updated");
  expect(texts(tree)).not.toContain("Updating your monthly report");
  act(() => tree.unmount());
});

test.each(["loading", "error", "unavailable"])(
  "%s reports never fabricate numeric results",
  (state) => {
    reporting = {
      report: undefined,
      isFetching: state === "loading",
      error: state === "error" ? {} : undefined,
      stale: false,
      refetch: jest.fn(),
    };
    const tree = mount(<BudgetContent {...props} />);
    expect(budgetSummaries(tree)).toHaveLength(0);
    expect(texts(tree)).not.toContain(formatCurrency(0, "USD"));
    act(() => {
      tree.unmount();
    });
  },
);
test("failed refresh keeps real cached figures and explicitly marks them stale", () => {
  reporting.error = {};
  reporting.stale = true;
  const tree = mount(<BudgetContent {...props} />);
  expect(texts(tree)).toContain("Showing your last available report.");
  expect(texts(tree)).toContain("Refresh failed");
  expect(budgetSummaries(tree)[0].props.report.summary.netSpent).toBe(600);
  act(() => {
    tree.unmount();
  });
});
test("Home omits empty detail controls when the report has no spending breakdown", () => {
  const tree = mount(
    <MonthlyOverview
      monthlyIncome={0}
      totalSpent={600}
      monthLabel="February"
      currencyCode="USD"
      isCurrentMonth={false}
      month={1}
      year={2026}
      daily={[]}
    />,
  );
  expect(texts(tree)).toContain("Net spending this month");
  expect(texts(tree)).not.toContain("Over recorded income");
  expect(texts(tree)).not.toContain("Monthly details");
  act(() => tree.unmount());
});

test.each([true, false])(
  "uses full-month comparisons only when the period has ended (current: %s)",
  (isCurrentMonth) => {
    const tree = mount(
      <MonthlyOverview
        monthlyIncome={0}
        totalSpent={600}
        monthLabel="February"
        currencyCode="USD"
        isCurrentMonth={isCurrentMonth}
        month={1}
        year={2026}
        report={{
          ...report,
          previousPeriod: {
            ...report.previousPeriod,
            netSpentChange: -25,
            spendingChangePercentage: -4,
          },
        }}
      />,
    );
    act(() => {
      tree.root
        .findAllByType(TouchableOpacity)
        .find((node) => node.props.accessibilityLabel === "Monthly details")!
        .props.onPress();
    });
    expect(
      texts(tree).includes("less net spending than the previous month"),
    ).toBe(!isCurrentMonth);
    act(() => tree.unmount());
  },
);

test("Profile recorded income uses the account currency and never invents zero while unavailable", () => {
  const props = {
    input: "1000",
    setInput: jest.fn(),
    monthLabel: "February",
    saving: false,
    onSave: jest.fn(),
    currencyCode: "EUR",
  };
  const tree = mount(<MonthlyIncome {...props} actualIncome={null} loading />);
  expect(texts(tree)).toContain("Loading recorded income");
  expect(texts(tree)).not.toContain(formatCurrency(0, "EUR"));
  act(() => {
    tree.update(<MonthlyIncome {...props} actualIncome={null} error />);
  });
  expect(texts(tree)).toContain("Recorded income unavailable");
  act(() => {
    tree.update(<MonthlyIncome {...props} actualIncome={0} />);
  });
  expect(texts(tree)).toContain(formatCurrency(0, "EUR"));
  expect(texts(tree)).toContain(formatCurrency(1000, "EUR"));
  act(() => {
    tree.unmount();
  });
});
jest.mock("@/utils/transaction/openSpending", () => ({openSpending: jest.fn()}));
