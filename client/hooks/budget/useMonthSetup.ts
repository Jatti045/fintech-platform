import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useApplyBudgetSuggestionsMutation,
  useGetBudgetSuggestionsQuery,
} from "@/store/api/apiSlice";
import { useThemedAlert } from "@/utils/themedAlert";
import { hapticSuccess } from "@/utils/haptics";
import { validateBudgetForm } from "@/utils/validation";
import type { IBudgetSuggestion } from "@/types/budget/types";

/**
 * An editable, selectable suggestion row — the user may edit the limit and
 * toggle whether the category is applied.
 */
export interface EditableSuggestion extends IBudgetSuggestion {
  /** Raw text input value (validated/parsed on apply). */
  limitInput: string;
  selected: boolean;
}

export interface UseMonthSetupOptions {
  month: number;
  year: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currencyCode: string;
}

/**
 * Cohesive orchestrator for the Smart Month Setup flow.
 *
 * Owns fetching suggestions (only while the modal is open), the editable/
 * selectable copy of each row, and the single atomic apply action. The server
 * never trusts the client for ownership or uniqueness — this hook simply
 * submits the user's confirmed choices and reports failures.
 *
 * State resets on every open so a dismissed session never leaks into the next
 * one, and so fresh data (post-apply) is re-suggested authoritatively.
 */
export const useMonthSetup = ({
  month,
  year,
  open,
  onOpenChange,
  currencyCode,
}: UseMonthSetupOptions) => {
  const { showAlert } = useThemedAlert();
  const [edits, setEdits] = useState<EditableSuggestion[]>([]);
  const [applying, setApplying] = useState(false);
  const applyInFlight = useRef(false);
  const currentKey = `${year}-${month}`;
  const lastInitializedKeyRef = useRef<string | null>(null);

  const query = useGetBudgetSuggestionsQuery(
    { currentMonth: month, currentYear: year },
    { skip: !open },
  );

  // Populate the editable rows when the modal opens AND authoritative data has
  // arrived for the active month/year. Resets between sessions and when month/year
  // changes so stale edits never leak across months or sessions.
  useEffect(() => {
    if (!open) {
      lastInitializedKeyRef.current = null;
      setEdits([]);
      return;
    }

    // Reset when month or year changes while modal remains open
    if (
      lastInitializedKeyRef.current !== null &&
      lastInitializedKeyRef.current !== currentKey
    ) {
      lastInitializedKeyRef.current = null;
      setEdits([]);
    }

    const isCurrentMonthData = Boolean(
      query.data && query.data.month === month && query.data.year === year,
    );
    if (isCurrentMonthData && lastInitializedKeyRef.current !== currentKey) {
      const data = query.data?.suggestions;
      if (!data) return;
      lastInitializedKeyRef.current = currentKey;
      setEdits(
        data.map((s) => ({
          ...s,
          limitInput: String(s.suggestedLimit),
          selected: true,
        })),
      );
    }
  }, [open, currentKey, month, year, query.data]);

  const [applyMutation] = useApplyBudgetSuggestionsMutation();

  const isCurrentMonthData = Boolean(
    query.data && query.data.month === month && query.data.year === year,
  );
  const suggestions = isCurrentMonthData
    ? (query.data?.suggestions ?? null)
    : null;
  const error =
    query.error && typeof query.error === "object" && "error" in query.error
      ? String((query.error as any).error)
      : null;
  const isLoading =
    (query.isFetching || (open && !isCurrentMonthData && !error)) &&
    edits.length === 0;
  const isEmpty =
    !isLoading &&
    !error &&
    isCurrentMonthData &&
    suggestions !== null &&
    suggestions.length === 0;

  const setLimit = useCallback((category: string, value: string) => {
    setEdits((prev) =>
      prev.map((e) =>
        e.category === category ? { ...e, limitInput: value } : e,
      ),
    );
  }, []);

  const toggleSelected = useCallback((category: string) => {
    setEdits((prev) =>
      prev.map((e) =>
        e.category === category ? { ...e, selected: !e.selected } : e,
      ),
    );
  }, []);

  const setAllSelected = useCallback((selected: boolean) => {
    setEdits((prev) => prev.map((e) => ({ ...e, selected })));
  }, []);

  const selectedEdits = useMemo(() => edits.filter((e) => e.selected), [edits]);
  const selectedCount = selectedEdits.length;
  const allSelected = edits.length > 0 && selectedCount === edits.length;

  const invalidCategories = selectedEdits
    .filter((row) => !validateBudgetForm(row.category, row.limitInput).valid)
    .map((row) => row.category);
  const selectedTotal = invalidCategories.length
    ? null
    : selectedEdits.reduce(
        (total, row) => total + Math.round(Number(row.limitInput) * 100),
        0,
      ) / 100;

  /** The action and the request cover exactly the same selected rows. */
  const apply = useCallback(async () => {
    if (
      applyInFlight.current ||
      selectedEdits.length === 0 ||
      invalidCategories.length > 0
    )
      return;
    const items = selectedEdits.map((row) => ({
      category: row.category,
      limit: Number(row.limitInput),
    }));
    applyInFlight.current = true;
    setApplying(true);
    try {
      const result = await applyMutation({ month, year, items });
      if (!result.error && result.data?.success) {
        const outcome = result.data.data;
        hapticSuccess();
        onOpenChange(false);
        if (outcome?.skipped) {
          showAlert({
            title: "Some limits were skipped",
            message: `${outcome.created + outcome.updated} budgets applied · ${outcome.skipped} skipped`,
          });
        }
        return;
      }
      showAlert({
        title: "Could not apply budgets",
        message:
          result.data?.message ??
          (typeof result.error === "object" &&
          result.error &&
          "error" in result.error
            ? String(result.error.error)
            : undefined) ??
          "Something went wrong. Please try again.",
      });
    } catch (err: any) {
      showAlert({
        title: "Error",
        message: err?.message || "Failed to apply budgets",
      });
    } finally {
      applyInFlight.current = false;
      setApplying(false);
    }
  }, [
    invalidCategories.length,
    selectedEdits,
    applyMutation,
    month,
    year,
    onOpenChange,
    showAlert,
  ]);

  return {
    suggestions,
    edits,
    isLoading,
    error,
    isEmpty,
    applying,
    selectedCount,
    selectedTotal,
    invalidCategories,
    allSelected,
    currencyCode,
    refetch: query.refetch,
    setLimit,
    toggleSelected,
    setAllSelected,
    apply,
  };
};

export default useMonthSetup;
