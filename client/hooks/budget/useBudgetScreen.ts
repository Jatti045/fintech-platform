import { useCallback, useMemo, useState } from "react";
import { useCalendar, useUser } from "@/hooks/useRedux";
import { useFinancialReport } from "@/hooks/reporting/useFinancialReport";
import { useRefresh } from "@/hooks/useRefresh";
import { useBudgetOperations } from "./useBudgetOperation";
import type { DisplayBudget, IBudget } from "@/types/budget/types";
import { mapReportBudgets } from "./mapReportBudgets";

export const useBudgetScreen = () => {
  const user = useUser();
  const calendar = useCalendar();
  const reporting = useFinancialReport(calendar.month, calendar.year);
  const { report, isFetching: isLoading } = reporting;
  const activeCurrency = report?.currency || user?.currency || "USD";
  const budgets = useMemo(() => mapReportBudgets(report), [report]);

  // Only the delete handler is needed at screen level;
  // create + update are fully managed inside BudgetModal.
  const { handleDeleteBudget } = useBudgetOperations();

  // ── Screen-level state ────────────────────────────────────────────────
  const [openSheet, setOpenSheet] = useState(false);
  /** Smart Month Setup modal (empty + unbudgeted states). */
  const [openSetup, setOpenSetup] = useState(false);
  const [editingBudget, setEditingBudget] = useState<IBudget | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const isSearching = searchQuery.trim().length > 0;
  const isInitialLoading = isLoading && budgets.length === 0 && !isSearching;

  const { refreshing, onRefresh } = useRefresh(async () => {
    await reporting.refetch();
  });

  // ── Derived data ──────────────────────────────────────────────────────

  const filteredBudgets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return budgets;
    return budgets.filter((b) =>
      (b.category ?? "").toLowerCase().includes(q),
    );
  }, [budgets, searchQuery]);

  // Auto-created Plaid categories with $0 limits are flagged "unbudgeted"
  // until the user assigns a limit. Group them under their own section.
  const { unbudgetedBudgets, budgetedBudgets } = useMemo(() => {
    const isUnbudgeted = (b: DisplayBudget) =>
      b.autoCreated === true || (b.displayLimit <= 0 && b.displaySpent > 0);
    return {
      unbudgetedBudgets: filteredBudgets.filter(isUnbudgeted),
      budgetedBudgets: filteredBudgets.filter((b) => !isUnbudgeted(b)),
    };
  }, [filteredBudgets]);

  const selectedBudget = filteredBudgets.find(
    (budget) => budget.id === selectedId,
  );

  const monthLabel = useMemo(
    () =>
      new Date(calendar.year, calendar.month, 1).toLocaleString(undefined, {
        month: "long",
      }),
    [calendar.year, calendar.month],
  );

  const hasBudgets = budgets.length > 0;

  // ── Stable callbacks ──────────────────────────────────────────────────

  const handleToggle = useCallback((budget: IBudget) => {
    setSelectedId((current) => (current === budget.id ? null : budget.id));
  }, []);

  const handleEditPress = useCallback((budget: IBudget) => {
    setEditingBudget(budget);
    setOpenSheet(true);
  }, []);

  const handleModalClose = useCallback(() => {
    setOpenSheet(false);
    setEditingBudget(null);
  }, []);

  const handleNewBudget = useCallback(() => {
    setOpenSheet(true);
  }, []);

  const handleOpenSetup = useCallback(() => {
    setOpenSetup(true);
  }, []);

  const handleCloseSetup = useCallback(() => {
    setOpenSetup(false);
  }, []);

  return {
    searchQuery,
    setSearchQuery,
    isSearching,
    filteredBudgets,
    budgetedBudgets,
    unbudgetedBudgets,
    selectedBudget,
    hasBudgets,
    hasSetLimits: budgets.some(({ limit }) => Math.round(limit * 100) > 0),
    isInitialLoading,
    refreshing,
    monthLabel,
    activeCurrency,
    openSheet,
    setOpenSheet,
    openSetup,
    editingBudget,
    reporting,
    month: calendar.month,
    year: calendar.year,
    handleToggle,
    handleEditPress,
    handleNewBudget,
    handleModalClose,
    handleOpenSetup,
    handleCloseSetup,
    handleDeleteBudget,
    onRefresh,
  };
};
