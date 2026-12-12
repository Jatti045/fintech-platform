import type { IFinancialReport } from "@/types/financialSummary/types";

// The report already values spending in account currency.
export function mapReportBudgets(report?: IFinancialReport) {
  if (!report) return [];
  return report.budgets.map((budget) => ({
    ...budget,
    date: new Date(budget.date),
    displayLimit: budget.limit,
    displaySpent: budget.spent,
    displayCurrency: report.currency,
  }));
}
