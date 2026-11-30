/** Compare only spending assigned to positive limits. All figures use the report currency. */
export function summarizeBudgetLimits(
  budgets: readonly { limit: number; spent: number }[],
  totalSpending: number,
) {
  let limitCents = 0;
  let spendingCents = 0;
  for (const budget of budgets) {
    const limit = Math.round(budget.limit * 100);
    if (limit <= 0) continue;
    limitCents += limit;
    spendingCents += Math.round(budget.spent * 100);
  }

  return {
    totalLimit: limitCents / 100,
    spendingWithinLimits: spendingCents / 100,
    remaining: (limitCents - spendingCents) / 100,
    outside: (Math.round(totalSpending * 100) - spendingCents) / 100,
    percent:
      limitCents > 0 ? Math.round((spendingCents / limitCents) * 100) : null,
  };
}

/** Over-limit categories first, followed by categories closest to their limits. */
export function compareBudgetUrgency(
  a: { remaining: number; utilizationPercentage: number | null },
  b: { remaining: number; utilizationPercentage: number | null },
) {
  return a.remaining < 0 || b.remaining < 0
    ? a.remaining - b.remaining
    : (b.utilizationPercentage ?? 0) - (a.utilizationPercentage ?? 0);
}
