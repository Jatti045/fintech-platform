// ─── Calendar Domain Types ──────────────────────────────────────────────────

export interface CalendarState {
  spending?: { label: string; budgetId?: string };
  month: number; // 0-11
  year: number; // full year
}
