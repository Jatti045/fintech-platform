import { clearSpending } from "@/store/slices/calendarSlice";
import { useAppDispatch } from "@/hooks/useRedux";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  useAuth,
  useCalendar,
  useTheme,
  useFinancialSummary,
  useTransactionMutationStatus,
} from "@/hooks/useRedux";
import { useGetBudgetsQuery, useGetTransactionCategoriesQuery } from "@/store/api/apiSlice";
import { parseAmountFilter } from "@/utils/transaction/amountFilter";
import { useRefresh } from "@/hooks/useRefresh";
import { useTransactionDisplayAmounts } from "./useTransactionDisplayAmounts";
import { useTransactionFilters } from "./useTransactionFilters";
import { useTransactionSearch } from "./useTransactionSearch";
import { useTransactionOperations } from "./useTransactionOperation";
import SectionHeader from "@/components/transaction/SectionHeader";
import TransactionRow from "@/components/transaction/TxRow";
import TransactionFeedback from "@/components/transaction/TransactionFeedback";
import ListFooter from "@/components/transaction/TxFooter";
import type {
  GroupedSection,
  TransactionItem,
} from "@/types/transaction/types";

/**
 * Cohesive orchestration hook for the Transactions tab: Redux selectors,
 * display transforms, search/filter/load-more coordination, the two loading
 * coordination mechanisms (search-clear suppression + filter loader), refresh,
 * modal state, loader message, and the SectionList render callbacks.
 */
export const useTransactionScreen = () => {
  // ── Redux selectors ─────────────────────────────────────────────────────
  const { user } = useAuth();
  const activeCurrency = user?.currency || "USD";
  const calendar = useCalendar();
  const dispatch = useAppDispatch();
  const spending = calendar.spending;
  const { THEME } = useTheme();
  const financialSummary = useFinancialSummary();

  const budgetsQuery = useGetBudgetsQuery({
    currentMonth: calendar.month,
    currentYear: calendar.year,
  });
  const budgets = budgetsQuery.data ?? [];

  // ── Filters ─────────────────────────────────────────────────────────────
  // Filter UI state; declared before the feed so the feed can subscribe with
  // the selected filter values.
  const periodKey = `${calendar.year}-${calendar.month}`;
  const [categoryFilter, setCategoryFilter] = useState({ id: "all", periodKey });
  const filterCategoryId = categoryFilter.periodKey === periodKey ? categoryFilter.id : "all";
  const setFilterCategoryId = useCallback((id: string) => {
    dispatch(clearSpending());
    setCategoryFilter({ id, periodKey });
  }, [dispatch, periodKey]);
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");

  const [categoriesRequested, setCategoriesRequested] = useState(false);
  const categoryQuery = useGetTransactionCategoriesQuery({
    currentMonth: calendar.month, currentYear: calendar.year,
  }, { skip: !categoriesRequested, refetchOnMountOrArgChange: 60 });
  const requestCategories = useCallback(() => setCategoriesRequested(true), []);
  const retryCategories = () => {
    void categoryQuery.refetch();
  };
  const selectedCategory = filterCategoryId.startsWith("category:")
    ? filterCategoryId.slice("category:".length) : null;
  const selectedBudgetId =
    !selectedCategory &&
    filterCategoryId !== "all" &&
    filterCategoryId !== "income" &&
    filterCategoryId !== "transfer_out" &&
    filterCategoryId !== "transfer_in"
      ? filterCategoryId
      : null;
  const amountFilter = parseAmountFilter(minAmount, maxAmount);

  // ── Server feed (search + filters + pagination) ─────────────────────────
  const {
    searchQuery,
    setSearchQuery,
    transactions,
    refreshTransactions,
    handleLoadMore,
    isLoading,
    isLoadingMore,
    hasNextPage,
    hasCurrentData,
    error: feedError,
  } = useTransactionSearch({
    currentMonth: calendar.month,
    currentYear: calendar.year,
    budgetId: spending ? spending.budgetId : selectedBudgetId,
    category: spending ? (spending.budgetId ? null : spending.label) : selectedCategory,
    ledgerKind: spending ? "spending" : filterCategoryId === "income"
      || filterCategoryId === "transfer_in"
      || filterCategoryId === "transfer_out" ? filterCategoryId : undefined,
    minAmount: amountFilter.min,
    maxAmount: amountFilter.max,
  });
  useEffect(() => {
    if (spending) {
      setCategoryFilter({ id: "all", periodKey });
      setSearchQuery("");
      setMinAmount("");
      setMaxAmount("");
    }
  }, [spending, periodKey, setSearchQuery]);
  const isSearching = searchQuery.trim().length > 0;

  const monthlyIncome = Number(financialSummary?.monthlyIncome || 0);
  const actualIncome = Number(financialSummary?.actualIncome || 0);
  const expectedIncome = Number(financialSummary?.expectedIncome || 0);

  const { displayTransactions } = useTransactionDisplayAmounts(
    transactions,
    activeCurrency,
  );

  const { sectionsWithTotals } = useTransactionFilters(
    displayTransactions,
    budgets,
    {
      filterCategoryId,
      minAmount: amountFilter.min,
      maxAmount: amountFilter.max,
    },
  );

  /** Clears the category/amount filter inputs. */
  const clearFilters = useCallback(() => {
    setFilterCategoryId("all");
    setMinAmount("");
    setMaxAmount("");
  }, [setFilterCategoryId]);

  // ── Search-clear skeleton suppression ───────────────────────────────────
  const [suppressInitialSkeleton, setSuppressInitialSkeleton] = useState(false);
  const clearSearchWaitingForLoadRef = useRef(false);
  const clearSearchSawLoadingRef = useRef(false);

  /** Forwards query changes; arms the skeleton-suppression refs when clearing. */
  const handleSearchQueryChange = useCallback(
    (nextQuery: string) => {
      const hadQuery = searchQuery.trim().length > 0;
      const clearingQuery = hadQuery && nextQuery.trim().length === 0;
      if (clearingQuery) {
        setSuppressInitialSkeleton(true);
        clearSearchWaitingForLoadRef.current = true;
        clearSearchSawLoadingRef.current = false;
      }
      setSearchQuery(nextQuery);
    },
    [searchQuery, setSearchQuery],
  );

  useEffect(() => {
    // Keep suppression active until the clear-search fetch has both started
    // and completed, avoiding a skeleton flash during debounce.
    if (!clearSearchWaitingForLoadRef.current) return;

    if (isLoading) {
      clearSearchSawLoadingRef.current = true;
      return;
    }

    if (clearSearchSawLoadingRef.current) {
      clearSearchWaitingForLoadRef.current = false;
      clearSearchSawLoadingRef.current = false;
      setSuppressInitialSkeleton(false);
    }
  }, [isLoading]);

  // ── Pull-to-refresh: transactions (respecting the query) + budgets ─────
  const { refreshing, onRefresh } = useRefresh(() =>
    Promise.all([refreshTransactions(), budgetsQuery.refetch(),
      ...(categoriesRequested ? [categoryQuery.refetch()] : [])]),
  );

  // Only the delete handler is needed at screen level;
  // create + update are fully managed inside TransactionModal.
  const { handleDeleteTransaction } = useTransactionOperations();

  // ── Create / edit modal state ──────────────────────────────────────────
  const [openSheet, setOpenSheet] = useState(false);
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionItem | null>(null);

  /** Open the modal in edit mode for the given transaction. */
  const handleEditPress = useCallback((tx: TransactionItem) => {
    setEditingTransaction(tx);
    setOpenSheet(true);
  }, []);

  /** Clear editing state when the modal closes. */
  const handleModalClose = useCallback(() => {
    setEditingTransaction(null);
  }, []);

  // ── Loader message / visibility ─────────────────────────────────────────
  // Only mutation operations drive the full-screen overlay. Filter changes
  // intentionally do not: genuinely-new filter combos are covered by the
  // standard screen loader (isInitialLoading below), and cache-served
  // transitions (e.g. back to "All") resolve instantly. A hand-rolled filter
  // overlay previously stayed visible forever because it waited for an
  // isFetching transition that RTK Query never produces for cached args.
  const { isAdding, isEditing, isDeleting } = useTransactionMutationStatus();
  const loaderMessage = isAdding
    ? "Adding transaction…"
    : isEditing
      ? "Updating transaction…"
      : isDeleting
        ? "Deleting transaction…"
        : "";
  const isLoaderVisible = isAdding || isEditing || isDeleting;

  // ── SectionList render callbacks ───────────────────────────────────────
  const renderSectionHeader = useCallback(
    ({ section }: { section: GroupedSection }) => (
      <SectionHeader
        title={section.title}
        total={section.total}
        currencyCode={activeCurrency}
      />
    ),
    [activeCurrency],
  );

  const renderItem = useCallback(
    ({
      item,
      index,
      section,
    }: {
      item: TransactionItem;
      index?: number;
      section?: GroupedSection;
    }) => {
      const isLast =
        section && typeof index === "number"
          ? index === section.data.length - 1
          : false;
      return (
        <TransactionRow
          tx={item}
          isLast={isLast}
          onEdit={handleEditPress}
          onDelete={handleDeleteTransaction}
        />
      );
    },
    [handleEditPress, handleDeleteTransaction],
  );

  const keyExtractor = useCallback(
    (item: TransactionItem, index: number) => item.id ?? String(index),
    [],
  );

  const listFooter =
    feedError && transactions.length > 0 ? (
      <TransactionFeedback
        theme={THEME}
        error
        onRetry={() => {
          void refreshTransactions();
        }}
      />
    ) : (
      <ListFooter
        hasNextPage={hasNextPage}
        isLoadingMore={isLoadingMore}
        hasTransactions={transactions.length > 0}
        onLoadMore={handleLoadMore}
      />
    );

  /** True only for the genuine first load (no data yet, not searching). */
  const isInitialLoading =
    isLoading &&
    transactions.length === 0 &&
    !isSearching &&
    !suppressInitialSkeleton;

  const listEmpty = (
    <TransactionFeedback
      theme={THEME}
      error={Boolean(feedError)}
      loading={!feedError && isInitialLoading}
      updating={!feedError && isLoading && !isInitialLoading}
      filtered={
        isSearching || filterCategoryId !== "all" || amountFilter.min !== null || amountFilter.max !== null
      }
      onRetry={() => {
        void refreshTransactions();
      }}
      onClear={() => {
        clearFilters();
        handleSearchQueryChange("");
      }}
    />
  );

  return {
    displayTransactions,
    spending,
    budgets: budgetsQuery.currentData ?? [],
    categories: categoryQuery.currentData ?? [],
    categoriesLoading: categoriesRequested && categoryQuery.isFetching,
    categoriesError: Boolean(categoryQuery.error),
    requestCategories,
    retryCategories,
    monthlyIncome,
    actualIncome,
    expectedIncome,
    activeCurrency,
    month: calendar.month,
    year: calendar.year,
    searchQuery,
    handleSearchQueryChange,
    isSearching,
    filterCategoryId,
    setFilterCategoryId,
    minAmount,
    setMinAmount,
    maxAmount,
    setMaxAmount,
    clearFilters,
    amountFilterError: amountFilter.error,
    sectionsWithTotals,
    keyExtractor,
    renderSectionHeader,
    renderItem,
    listFooter,
    listEmpty,
    ledgerReady: hasCurrentData && !isLoading && !feedError,
    ledgerError: Boolean(feedError),
    refreshing,
    onRefresh,
    openSheet,
    setOpenSheet,
    editingTransaction,
    handleModalClose,
    isLoaderVisible,
    loaderMessage,
  };
};
