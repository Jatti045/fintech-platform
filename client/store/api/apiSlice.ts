import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";
import transactionClassificationAPI from "@/api/transactionClassification";
import transactionAPI, { type LedgerKind } from "@/api/transaction";
import type { ThunkDispatch, UnknownAction } from "@reduxjs/toolkit";
import { sessionGeneration } from "@/utils/session";
import budgetAPI from "@/api/budget";
import financialSummaryAPI from "@/api/financialSummary";
import recurringAPI from "@/api/recurring";
import { PAGINATION_LIMIT } from "@/constants/appConfig";
import type {
  CreateTransactionInput,
  ITransaction,
  ITransactionPagination,
  ITransactionResponse,
} from "@/types/transaction/types";
import type {
  IBudget,
  IBudgetData,
  IBudgetSuggestions,
  IApplySuggestionsResult,
} from "@/types/budget/types";
import type { IFinancialSummary } from "@/types/financialSummary/types";
import type { IRecurringPaymentsResponseData } from "@/types/recurring/types";
import type { IApiResponse } from "@/types/api/types";

/**
 * The single owner for month-scoped server-state fetching.
 *
 * All transactions / budgets / financial-summary reads and writes go through
 * this slice. Cache entries are keyed per month + filter set (page is
 * deliberately excluded and handled by `merge`), which makes cross-month
 * race conditions structurally impossible: two months can never clobber each
 * other's entry, replacing the previous hand-rolled `latestRequestId` guards.
 */

export interface MonthArgs {
  currentMonth: number;
  currentYear: number;
}

export interface GetTransactionsArgs extends MonthArgs {
  searchQuery?: string;
  startDate?: string | null;
  endDate?: string | null;
  budgetId?: string | null;
  category?: string | null;
  ledgerKind?: LedgerKind;
  minAmount?: number | null;
  maxAmount?: number | null;
  page?: number;
  limit?: number;
}

export interface TransactionsEnvelope {
  transaction: ITransaction[];
  pagination?: ITransactionPagination;
}

/** A `{year, month}` pair identifying one month-scoped cache tag. */
export interface MonthKey {
  year: number;
  month: number;
}

/** Cache-tag id for a month (`"year-month"`), shared with cachePersistence. */
export const monthTagId = ({ year, month }: MonthKey) => `${year}-${month}`;

const argsMonth = (a: MonthArgs) => ({
  year: a.currentYear,
  month: a.currentMonth,
});

const monthTags = <
  T extends "Transactions" | "Budgets" | "Summary" | "Suggestions" | "Categories",
>(
  type: T,
  months: (MonthKey | undefined | null)[],
) => {
  const seen = new Set<string>();
  const tags: { type: T; id: string }[] = [];
  for (const m of months) {
    if (!m) continue;
    const id = monthTagId(m);
    if (seen.has(id)) continue;
    seen.add(id);
    tags.push({ type, id });
  }
  return tags;
};

/** Derive the month a transaction date falls in (UTC accounting domain). */
export const monthOfDate = (date?: string | Date | null): MonthKey | null => {
  if (!date) return null;
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
};

const toError = (e: any) => ({
  status: "CUSTOM_ERROR" as const,
  error: e?.message || "Request failed",
});

/**
 * Pagination metadata is taken verbatim from the backend (which computes it
 * from an authoritative COUNT query). It is never fabricated client-side, so
 * a cached entry can never claim `totalPages: 1` when more pages exist.
 */
/**
 * Page 1 replaces the accumulated list; page N appends with id-deduping.
 *
 * Deduping matters because a mutation invalidates the month tag and RTK Query
 * refetches every subscribed entry with its ORIGINAL args — including
 * already-appended higher pages. Without dedup those re-appends would create
 * duplicate rows.
 */
function mergeTransactions(
  current: TransactionsEnvelope,
  incoming: TransactionsEnvelope,
  {
    arg,
  }: {
    arg: GetTransactionsArgs;
    baseQueryMeta: unknown;
    requestId: string;
    fulfilledTimeStamp: number;
  },
) {
  const existing = current.transaction ?? [];
  const incomingItems = incoming.transaction ?? [];
  const page = arg.page ?? 1;
  const seen = new Set<string>();
  current.transaction = (page <= 1 ? incomingItems : [...existing, ...incomingItems])
    .filter((row) => {
      if (!row.id) return true;
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });

  // Always store backend-authoritative pagination metadata verbatim; it is
  // never fabricated client-side, so cached months can't claim false
  // `totalPages` / `hasNextPage`.
  if (incoming.pagination) current.pagination = incoming.pagination;
}

type LedgerDispatch = ThunkDispatch<unknown, unknown, UnknownAction>;

export function resetLedgerPage(args: GetTransactionsArgs) {
  return async (dispatch: LedgerDispatch) => {
    const generation = sessionGeneration();
    const running = dispatch(api.util.getRunningQueryThunk("getTransactions", args));
    if (running) {
      running.abort();
      await running;
    }
    if (generation !== sessionGeneration()) return;
    return dispatch(api.endpoints.getTransactions.initiate(
      { ...args, page: 1 }, { forceRefetch: true, subscribe: false },
    ));
  };
}

export function resetLedgerPages(months?: MonthKey[]) {
  return (dispatch: LedgerDispatch, getState: () => unknown) => {
    const state = getState() as Parameters<typeof api.util.selectCachedArgsForQuery>[0];
    // RTK Query keeps live subscription counts in middleware. The Redux
    // snapshot is batched, so it can still list a just-unmounted subscriber.
    const subscriptions = dispatch(api.internalActions.internal_getRTKQSubscriptions()) as unknown as {
      getSubscriptionCount: (queryCacheKey: string) => number;
    };
    return Promise.all(Object.entries(state.api.queries).map(([queryCacheKey, entry]) => {
      if (entry?.endpointName !== "getTransactions") return;
      const args = entry.originalArgs as unknown as GetTransactionsArgs;
      if (months && !months.some(
        ({ month, year }) => args.currentMonth === month && args.currentYear === year,
      )) return;
      if (subscriptions.getSubscriptionCount(queryCacheKey)) {
        return dispatch(resetLedgerPage(args));
      }
      dispatch(api.util.getRunningQueryThunk("getTransactions", args))?.abort();
      const key = queryCacheKey as Parameters<typeof api.internalActions.removeQueryResult>[0]["queryCacheKey"];
      dispatch(api.internalActions.removeQueryResult({ queryCacheKey: key }));
    }));
  };
}

type LedgerMutationLifecycle = {
  dispatch: LedgerDispatch;
  queryFulfilled: Promise<unknown>;
};

async function refreshAfterLedgerMutation(
  { dispatch, queryFulfilled }: LedgerMutationLifecycle,
  refreshCategories = false,
  months?: MonthKey[],
) {
  const generation = sessionGeneration();
  try { await queryFulfilled; } catch { return; }
  if (generation !== sessionGeneration()) return;
  if (refreshCategories) dispatch(api.util.invalidateTags(["Categories"]));
  await dispatch(resetLedgerPages(months));
}

const refreshLedgerAfterWrite = (_arg: unknown, lifecycle: LedgerMutationLifecycle) =>
  refreshAfterLedgerMutation(lifecycle);

const refreshLedgerAfterCreate = (transaction: CreateTransactionInput, lifecycle: LedgerMutationLifecycle) => {
  const months: MonthKey[] = [];
  if (transaction.month != null && transaction.year != null) {
    months.push({ month: transaction.month, year: transaction.year });
  }
  const dateMonth = monthOfDate(transaction.date);
  if (dateMonth) months.push(dateMonth);
  return refreshAfterLedgerMutation(lifecycle, false, months);
};

const refreshClassificationQueries = (_arg: unknown, lifecycle: LedgerMutationLifecycle) =>
  refreshAfterLedgerMutation(lifecycle, true);

export const api = createApi({
  reducerPath: "api",
  // All endpoints use `queryFn` and call the typed API layer directly (which
  // owns axios/auth/error normalization); the base query itself is never hit.
  baseQuery: fakeBaseQuery(),
  tagTypes: [
    "Transactions",
    "Categories",
    "Budgets",
    "Summary",
    "Suggestions",
    "Recurring",
  ],
  /**
   * Cold-start revalidation strategy: hydrated cache entries are seeded via
   * `upsertQueryData` in `cachePersistence.ts` and then explicitly
   * `invalidateTags`d for the seeded month, so the first subscription renders
   * the seed instantly AND refetches authoritative data (legacy SWR cadence).
   * A blanket `refetchOnMountOrArgChange: true` was rejected: it made every
   * tag invalidation fire its refetch twice.
   */
  endpoints: (build) => ({
    getTransactions: build.query<TransactionsEnvelope, GetTransactionsArgs>({
      queryFn: async (args) => {
        try {
          const response = await transactionAPI.fetchAll({
            searchQuery: args.searchQuery ?? "",
            currentMonth: args.currentMonth,
            currentYear: args.currentYear,
            startDate: args.startDate ?? null,
            endDate: args.endDate ?? null,
            budgetId: args.budgetId ?? null,
            category: args.category ?? null,
            ...(args.ledgerKind ? { ledgerKind: args.ledgerKind } : {}),
            minAmount: args.minAmount ?? null,
            maxAmount: args.maxAmount ?? null,
            page: args.page ?? 1,
            limit: args.limit == null ? PAGINATION_LIMIT : args.limit,
          });
          const rawTransactions = response.data?.transaction ?? [];
          const normalized = rawTransactions.map((t: any) => ({
            ...t,
            budgetId: t.budgetId ?? t.budget?.id ?? null,
          }));
          return {
            data: {
              transaction: normalized,
              pagination: response.data?.pagination,
            },
          };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const a = queryArgs as GetTransactionsArgs;
        const canonicalLimit = a.limit == null ? PAGINATION_LIMIT : a.limit;
        return `${endpointName}(${JSON.stringify([
          a.currentYear,
          a.currentMonth,
          (a.searchQuery ?? "").trim(),
          a.budgetId ?? null,
          a.category?.trim().toLowerCase() || null,
          a.minAmount ?? null,
          a.maxAmount ?? null,
          a.startDate ?? null,
          a.endDate ?? null,
          canonicalLimit,
          ...(a.ledgerKind ? [a.ledgerKind] : []),
        ])})`;
      },
      merge: mergeTransactions,
      // Parity with the old thunk semantics: searches/filters always hit the
      // network (only unfiltered month views are allowed to serve cache),
      // and moving between pages must force a fetch since the cache key
      // deliberately excludes `page`.
      forceRefetch: ({ currentArg, previousArg }) => {
        if (previousArg?.page !== currentArg?.page) return true;
        const hasActiveFilters =
          Boolean((currentArg?.searchQuery ?? "").trim()) ||
          Boolean(currentArg?.budgetId) ||
          Boolean(currentArg?.category) ||
          Boolean(currentArg?.ledgerKind) ||
          currentArg?.minAmount != null ||
          currentArg?.maxAmount != null;
        return hasActiveFilters;
      },
      providesTags: (_result, _error, arg) => [
        { type: "Transactions", id: monthTagId(argsMonth(arg)) },
      ],
    }),

    // The existing transaction API is the category authority (including bank
    // and custom income categories). Read every unfiltered page so the catalog
    // never depends on the search, amount range, or currently loaded feed page.
    getTransactionCategories: build.query<string[], MonthArgs>({
      queryFn: async (args, { signal }) => {
        try {
          const categories = new Map<string, string>();
          let page = 1;
          while (true) {
            if (signal.aborted) throw new Error("Category request cancelled");
            const response = await transactionAPI.fetchAll({
              ...args, searchQuery: "", page, limit: 100,
            });
            for (const tx of response.data.transaction) {
              const label = tx.category?.trim();
              if (label) categories.set(label.toLowerCase(), label);
            }
            if (!response.data.pagination?.hasNextPage) break;
            page += 1;
          }
          return { data: [...categories.values()].sort((a, b) => a.localeCompare(b)) };
        } catch (e) {
          return { error: toError(e) };
        }
      },
      providesTags: (_r, _e, args) => monthTags("Categories", [argsMonth(args)]),
    }),

    getBudgets: build.query<IBudget[], MonthArgs>({
      queryFn: async (args) => {
        try {
          const response = await budgetAPI.fetchAll(args);
          return { data: response?.data ?? [] };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      providesTags: (_result, _error, arg) => [
        { type: "Budgets", id: monthTagId(argsMonth(arg)) },
      ],
    }),

    /**
     * Smart Month Setup — suggested limits for a month. Read-only; cached per
     * month under its own tag. Re-suggesting a month whose budgets changed
     * (via apply or a budget mutation) refreshes this entry because those
     * mutations invalidate the month's `Suggestions` tag.
     */
    getBudgetSuggestions: build.query<IBudgetSuggestions, MonthArgs>({
      queryFn: async (args) => {
        try {
          const response = await budgetAPI.fetchSuggestions(args);
          if (!response?.data) {
            return {
              data: {
                year: args.currentYear,
                month: args.currentMonth,
                suggestions: [],
              },
            };
          }
          return { data: response.data };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      providesTags: (_result, _error, arg) => [
        { type: "Suggestions", id: monthTagId(argsMonth(arg)) },
      ],
    }),

    /**
     * Upcoming Bills — recurring-payment predictions derived from history.
     * Keyed per local calendar day (`today`) so a cached prediction set can
     * never outlive midnight; invalidated by every transaction mutation via
     * the shared `Recurring` tag (a new charge extends or confirms a series).
     */
    getRecurringPayments: build.query<
      IRecurringPaymentsResponseData,
      { today: string }
    >({
      queryFn: async ({ today }) => {
        try {
          const response = await recurringAPI.fetchUpcoming(today);
          return {
            data: response?.data ?? { recurringPayments: [] },
          };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      providesTags: () => [{ type: "Recurring", id: "all" }],
    }),

    /**
     * Smart Month Setup — apply the user-confirmed batch atomically. The
     * server never overwrites a manually configured limit. Invalidates the
     * month's budgets/summary (so the Budget tab and Home refresh) and its
     * suggestions (so a re-opened setup is authoritative).
     */
    applyBudgetSuggestions: build.mutation<
      IApiResponse<IApplySuggestionsResult>,
      {
        month: number;
        year: number;
        items: { category: string; limit: number }[];
      }
    >({
      queryFn: async (payload) => {
        try {
          const response = await budgetAPI.applySuggestions(payload);
          return { data: response };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      invalidatesTags: (_r, _e, arg) => [
        {
          type: "Budgets",
          id: monthTagId({ year: arg.year, month: arg.month }),
        },
        {
          type: "Summary",
          id: monthTagId({ year: arg.year, month: arg.month }),
        },
        {
          type: "Suggestions",
          id: monthTagId({ year: arg.year, month: arg.month }),
        },
      ],
    }),

    getFinancialReport: build.query<import("@/types/financialSummary/types").IFinancialReport, MonthArgs>({
      queryFn: async (args) => {
        try {
          const response = await financialSummaryAPI.fetchReport(args);
          if (!response.success || !response.data || response.data.month !== args.currentMonth || response.data.year !== args.currentYear) {
            throw new Error("Financial report unavailable");
          }
          return { data: response.data };
        } catch (e) { return { error: toError(e) }; }
      },
      providesTags: (_r, _e, arg) => [
        { type: "Summary", id: monthTagId(argsMonth(arg)) },
        { type: "Budgets", id: monthTagId(argsMonth(arg)) },
        { type: "Summary", id: "reports" },
      ],
    }),

    getFinancialSummary: build.query<IFinancialSummary, MonthArgs>({
      queryFn: async (args) => {
        try {
          const response = await financialSummaryAPI.fetchSummary(args);
          return { data: response?.data };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      providesTags: (_result, _error, arg) => [
        { type: "Summary", id: monthTagId(argsMonth(arg)) },
      ],
    }),

    resetTransactionClassification: build.mutation<unknown, string>({
      queryFn: async (id) => {
        try { return { data: (await transactionClassificationAPI.reset(id)).data }; }
        catch (e: any) { return { error: toError(e) }; }
      },
      onQueryStarted: refreshClassificationQueries,
      invalidatesTags: ["Budgets", "Summary", "Recurring", "Suggestions"],
    }),

    createTransaction: build.mutation<
      ITransactionResponse<ITransaction>,
      CreateTransactionInput
    >({
      queryFn: async (transaction) => {
        try {
          const response = await transactionAPI.create(transaction);
          if (response?.data?.transaction) {
            const t = response.data.transaction as any;
            t.budgetId = t.budgetId ?? t.budget?.id ?? null;
          }
          return { data: response };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      onQueryStarted: refreshLedgerAfterCreate,
      invalidatesTags: (_r, _e, tx) => {
        const fromArgs =
          tx.month != null && tx.year != null
            ? [{ year: tx.year, month: tx.month }]
            : [];
        return [
          ...monthTags("Categories", [...fromArgs, monthOfDate(tx.date)]),
          ...monthTags("Budgets", [...fromArgs, monthOfDate(tx.date)]),
          ...monthTags("Summary", [...fromArgs, monthOfDate(tx.date)]),
          { type: "Summary", id: "reports" },
          { type: "Recurring", id: "all" },
        ];
      },
    }),

    updateTransaction: build.mutation<
      ITransactionResponse<ITransaction>,
      {
        id: string;
        updates: Partial<ITransaction>;
        /** Months whose cached lists may be affected (old and/or new month). */
        invalidateMonths?: MonthKey[];
      }
    >({
      queryFn: async ({ id, updates }) => {
        try {
          const response = await transactionAPI.update(id, updates);
          if (response?.data?.transaction) {
            const t = response.data.transaction as any;
            t.budgetId = t.budgetId ?? t.budget?.id ?? null;
          }
          return { data: response };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      onQueryStarted: refreshLedgerAfterWrite,
      invalidatesTags: () => {
        return [
          // Reconciliation can change a counterpart in another month. The
          // API does not expose all affected months, so refresh derived totals.
          { type: "Categories" },
          { type: "Budgets" },
          { type: "Summary" },
          { type: "Recurring", id: "all" },
        ];
      },
    }),

    deleteTransaction: build.mutation<
      ITransactionResponse<null>,
      { id: string; invalidateMonths: MonthKey[] }
    >({
      queryFn: async ({ id }) => {
        try {
          const response = await transactionAPI.delete(id);
          return { data: response };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      onQueryStarted: refreshLedgerAfterWrite,
      invalidatesTags: () => {
        return [
          { type: "Categories" },
          { type: "Budgets" },
          { type: "Summary" },
          { type: "Recurring", id: "all" },
        ];
      },
    }),

    createBudget: build.mutation<IApiResponse<IBudget>, IBudgetData>({
      queryFn: async (budgetData) => {
        try {
          const response = await budgetAPI.create(budgetData);
          return { data: response };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      invalidatesTags: (_r, _e, b) => [
        ...monthTags("Budgets", [{ year: b.year, month: b.month }]),
        ...monthTags("Suggestions", [{ year: b.year, month: b.month }]),
      ],
    }),

    updateBudget: build.mutation<
      IApiResponse<IBudget>,
      {
        id: string;
        updates: Partial<IBudget>;
        invalidateMonths?: MonthKey[];
      }
    >({
      queryFn: async ({ id, updates }) => {
        try {
          const response = await budgetAPI.update(id, updates as any);
          return { data: response };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      invalidatesTags: (_r, _e, arg) => [
        ...monthTags("Budgets", arg.invalidateMonths ?? []),
        ...monthTags("Suggestions", arg.invalidateMonths ?? []),
      ],
    }),

    deleteBudget: build.mutation<
      IApiResponse<null>,
      { id: string; invalidateMonths: MonthKey[] }
    >({
      queryFn: async ({ id }) => {
        try {
          const response = await budgetAPI.delete(id);
          return { data: response };
        } catch (e: any) {
          return { error: toError(e) };
        }
      },
      invalidatesTags: (_r, _e, arg) => [
        ...monthTags("Budgets", arg.invalidateMonths ?? []),
        ...monthTags("Suggestions", arg.invalidateMonths ?? []),
      ],
    }),
  }),
});

export const {
  useGetTransactionsQuery,
  useGetTransactionCategoriesQuery,
  useGetBudgetsQuery,
  useGetFinancialSummaryQuery,
  useGetFinancialReportQuery,
  useGetBudgetSuggestionsQuery,
  useApplyBudgetSuggestionsMutation,
  useGetRecurringPaymentsQuery,
  useCreateTransactionMutation,
  useUpdateTransactionMutation,
  useDeleteTransactionMutation,
  useCreateBudgetMutation,
  useUpdateBudgetMutation,
  useDeleteBudgetMutation,
} = api;

/** Default (unfiltered, page-1) query args for the selected calendar month. */
export const defaultTransactionArgs = (
  month: number,
  year: number,
  limit: number = PAGINATION_LIMIT,
): GetTransactionsArgs => ({
  currentMonth: month,
  currentYear: year,
  searchQuery: "",
  page: 1,
  limit,
});

export default api;
