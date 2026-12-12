import React from "react";
import renderer, { act } from "react-test-renderer";
import TransactionRow from "@/components/transaction/TxRow";
import { useTransactionFilters } from "@/hooks/transaction/useTransactionFilters";
import type { TransactionItem } from "@/types/transaction/types";

jest.mock("@/hooks/useRedux", () => ({
  useTheme: () => ({ THEME: {} }), useBudgets: () => [],
}));
jest.mock("@/components/global/SwipeableRow", () => ({
  __esModule: true, default: ({ children }: { children: React.ReactNode }) => children,
}));

test.each([false, true])("both movement legs retain their direction (credit card payment: %s)", (isCreditCardPayment) => {
  const outgoing = { id: "out", name: "Checking to Savings", category: "Transfer Out", date: "2026-03-15", amount: 500,
    type: "EXPENSE", isTransfer: true, isCreditCardPayment, baseCurrency: "USD" } as TransactionItem;
  const incoming = { ...outgoing, id: "in", name: "Savings from Checking", category: "Transfer In", type: "INCOME" } as TransactionItem;
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<>
    <TransactionRow tx={outgoing} onEdit={jest.fn()} onDelete={jest.fn()} />
    <TransactionRow tx={incoming} onEdit={jest.fn()} onDelete={jest.fn()} />
  </>); });
  const text = tree.root.findAllByType("Text" as any).map(node => [node.props.children].flat().join(""));
  expect(text).toContain("Checking to Savings");
  expect(text).toContain("Savings from Checking");
  const label = isCreditCardPayment ? "Credit card payment" : "Transfer";
  expect(text.filter(value => value.includes(`·  ${label}`))).toHaveLength(2);
  expect(text.some(value => value.includes("−$500"))).toBe(true);
  expect(text.some(value => value.includes("+$500"))).toBe(true);
  act(() => { tree.unmount(); });
});

test("repayments stay in history and only appear in their directional transfer filter", () => {
  const purchase = { id: "purchase", name: "Lunch", category: "Food", date: "2026-03-15", amount: 20, type: "EXPENSE" };
  const debit = { ...purchase, id: "debit", name: "Payment sent", category: "Loan Payments", isTransfer: true, isCreditCardPayment: true };
  const credit = { ...debit, id: "credit", name: "Payment received", type: "INCOME" };
  const income = { ...purchase, id: "income", name: "Payroll", category: "Income", type: "INCOME" };
  const rows = [purchase, debit, credit, income];

  let result!: ReturnType<typeof useTransactionFilters>;
  function Ledger({ category }: { category: string }) {
    result = useTransactionFilters(rows, [], { filterCategoryId: category, minAmount: null, maxAmount: null });
    return null;
  }
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Ledger category="all" />); });
  expect(result.sectionsWithTotals[0].total).toBe(20);
  expect(result.filteredTransactions).toHaveLength(4);
  for (const [category, row] of [["income", income], ["transfer_out", debit], ["transfer_in", credit]] as const) {
    act(() => { tree.update(<Ledger category={category} />); });
    expect(result.filteredTransactions).toEqual([row]);
  }
  act(() => { tree.unmount(); });
});
