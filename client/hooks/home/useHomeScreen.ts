import { useCallback, useMemo } from "react";
import { useAppDispatch, useCalendar, useUser } from "@/hooks/useRedux";
import { setMonthYear } from "@/store/slices/calendarSlice";
import {
  defaultTransactionArgs,
  useGetBudgetsQuery,
  useGetRecurringPaymentsQuery,
  useGetTransactionsQuery,
} from "@/store/api/apiSlice";
import { useFinancialReport } from "@/hooks/reporting/useFinancialReport";
import { useRefresh } from "@/hooks/useRefresh";
import { useTransactionDisplayAmounts } from "@/hooks/transaction/useTransactionDisplayAmounts";
import { useBudgetDisplayAmounts } from "@/hooks/budget/useBudgetDisplayAmounts";
import { PAGINATION_LIMIT } from "@/constants/appConfig";
import type { CalendarState } from "@/types/calendar/types";
import type { IBudget } from "@/types/budget/types";
import type { ITransaction } from "@/types/transaction/types";
import { useDismissedBills } from "@/hooks/home/useDismissedBills";

/**
 * Stable empty-array fallbacks.
 *
 * The display-amount hooks run `setState` from effects keyed on these inputs,
 * so the fallbacks MUST be referentially stable — an inline `?? []` creates a
 * new array every render and, while RTK Query data is pending, produces an
 * infinite effect/render loop (the old slices had stable initial states).
 */
const NO_TRANSACTIONS: ITransaction[] = [];
const NO_BUDGETS: IBudget[] = [];

/**
 * Cohesive orchestration hook for the Home tab.
 *
 * Owns everything the screen needs that is neither global Redux state nor
 * pure presentation:
 *
 *  - month-scoped RTK Query subscriptions (transactions, budgets, summary).
 *    Subscribing is the only fetch mechanism — requests are deduped across
 *    all screens viewing the same month, and cache entries are keyed per
 *    month so navigation can never mix months.
 *  - backend-normalized financial aggregates
 *  - month metadata + calendar navigation handlers
 *
 * Contains no JSX. Global data stays in Redux; display transforms stay in
 * `useTransactionDisplayAmounts` / `useBudgetDisplayAmounts`.
 */
export const useHomeScreen = () => {
  const dispatch = useAppDispatch();
  const user = useUser();
  const activeCurrency = user?.currency || "USD";
  const calendar = useCalendar();

  const transactionsQuery = useGetTransactionsQuery({
    ...defaultTransactionArgs(calendar.month, calendar.year),
    limit: PAGINATION_LIMIT,
  });
  const budgetsQuery = useGetBudgetsQuery({
    currentMonth: calendar.month,
    currentYear: calendar.year,
  });
  const financialSummaryQuery = useFinancialReport(
    calendar.month,
    calendar.year,
  );

  const transactions =
    transactionsQuery.currentData?.transaction ?? NO_TRANSACTIONS;
  const budgets = budgetsQuery.currentData ?? NO_BUDGETS;
  const financialSummary = financialSummaryQuery.report?.summary ?? null;

  // ── Upcoming Bills ─────────────────────────────────────────────────────
  // Predictions are day-scoped (`today` busts the cache at midnight) and
  // filtered client-side by persisted dismissals. Failures degrade silently —
  // Home's other content must never be blocked by an analytics nicety.
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const recurringQuery = useGetRecurringPaymentsQuery({ today: todayKey });

  const { dismissedKeys, latestChange, handleDismissBill, handleRestoreBill } =
    useDismissedBills(user?.id);

  const { upcomingBills, hiddenBills, latestBillChange } = useMemo(() => {
    const all = recurringQuery.currentData?.recurringPayments ?? [];
    const names = new Map(all.map((bill) => [bill.seriesKey, bill.name]));
    const hidden = new Set(dismissedKeys);
    const billName = (key: string) => names.get(key) ?? key;
    return {
      upcomingBills: all.filter((bill) => !hidden.has(bill.seriesKey)).slice(0, 5),
      hiddenBills: dismissedKeys.map((key) => ({ key, name: billName(key) })),
      latestBillChange: latestChange && { ...latestChange, name: billName(latestChange.key) },
    };
  }, [recurringQuery.currentData, dismissedKeys, latestChange]);

  const due = new Date(upcomingBills[0]?.nextExpectedDate ?? "");
  const dueDay = Date.UTC(
    due.getUTCFullYear(),
    due.getUTCMonth(),
    due.getUTCDate(),
  );
  const nextBillSoon = dueDay >= today && dueDay <= today + 7 * 86_400_000;

  const { displayTransactions } = useTransactionDisplayAmounts(
    transactions,
    activeCurrency,
  );
  const { displayBudgets } = useBudgetDisplayAmounts(
    budgets,
    transactions,
    activeCurrency,
  );

  // ── Pull-to-refresh: force a network revalidation of all three sources ─
  const { refreshing, onRefresh } = useRefresh(() =>
    Promise.all([
      transactionsQuery.refetch(),
      budgetsQuery.refetch(),
      financialSummaryQuery.refetch(),
      recurringQuery.refetch(),
    ]),
  );

  // ── Month metadata (trivial — computed directly, no memo) ─────────────
  const isCurrentMonth =
    calendar.month === now.getUTCMonth() &&
    calendar.year === now.getUTCFullYear();
  const monthLabel = `${new Date(calendar.year, calendar.month, 1).toLocaleString(undefined, { month: "long" })} ${calendar.year}`;

  // ── Calendar navigation ───────────────────────────────────────────────
  const handleMonthChange = useCallback(
    (value: CalendarState) => {
      dispatch(setMonthYear(value));
    },
    [dispatch],
  );

  return {
    reporting: financialSummaryQuery,
    transactionsLoading:
      transactionsQuery.isFetching && !transactionsQuery.currentData,
    transactionsError: Boolean(transactionsQuery.error),
    retryTransactions: () => {
      void transactionsQuery.refetch();
    },
    billsLoading: recurringQuery.isFetching && !recurringQuery.currentData,
    billsError: Boolean(recurringQuery.error),
    retryBills: () => {
      void recurringQuery.refetch();
    },
    transactions,
    displayTransactions,
    displayBudgets,
    activeCurrency,
    monthlyIncome: Number(financialSummary?.monthlyIncome || 0),
    // The API guarantees that all summary fields are already denominated in
    // the user's selected currency; never convert an aggregate client-side.
    expenseTotal: Number(financialSummary?.totalAmount || 0),
    monthLabel,
    currentPeriod: { month: now.getUTCMonth(), year: now.getUTCFullYear() },
    isCurrentMonth,
    month: calendar.month,
    year: calendar.year,
    upcomingBills,
    nextBillSoon,
    handleDismissBill,
    hiddenBills,
    latestBillChange,
    handleRestoreBill,
    refreshing,
    onRefresh,
    handleMonthChange,
  };
};
