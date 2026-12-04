import { parseCallback, CALLBACK_PATH } from "@/features/buddy/chatgpt-oidc";
import { readBuddyResponse } from "@/features/buddy/chatgpt-response";
import { BUDDY_INSTRUCTIONS, buildBuddyContext } from "@/features/buddy/month-context";
import type { IFinancialReport } from "@/types/financialSummary/types";

const state = "original";
const client = "oaiapp_original";
const path = `${CALLBACK_PATH}?state=${state}&code=ok`;

it.each([
  [`${path}&state=original`, client],
  [`${path}&client_id=oaiapp_replaced`, client],
  [`${path}&iss=https://other.invalid`, client],
  [path, null],
  [`${path}&client_id=dynamic_agent_client`, null],
  [`https://other.invalid${path}`, client],
])("rejects malformed or mismatched callbacks (%s)", (target, savedClient) => {
  expect(() => parseCallback(target, state, savedClient)).toThrow("connect");
});

it("keeps a returning client ID and handles explicit denial", () => {
  expect(parseCallback(path, state, client)).toEqual({ code: "ok", clientId: client });
  expect(() => parseCallback(`${CALLBACK_PATH}?state=${state}&error=access_denied`, state, client))
    .toThrow("cancelled");
});

function body(events: unknown[]) {
  const text = events.map((event) => `data: ${JSON.stringify(event)}\r\n\r\n`).join("");
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const byte of new TextEncoder().encode(text)) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
}

it("reassembles UTF-8 and SSE boundaries and waits for a completed response", async () => {
  await expect(readBuddyResponse(body([
    { type: "response.output_text.delta", delta: "Dépenses " },
    { type: "response.output_text.delta", delta: "24 $" },
    { type: "response.completed" },
  ]))).resolves.toEqual({ text: "Dépenses 24 $", truncated: false });
});

it("rejects a partial stream and obeys a plan limit reported after streaming starts", async () => {
  const text = { type: "response.output_text.delta", delta: "partial" };
  await expect(readBuddyResponse(body([text]))).rejects.toMatchObject({ code: "temporary" });
  await expect(readBuddyResponse(body([text, {
    type: "response.failed", response: { error: { code: "subscription_sharing_usage_limit_exceeded" } },
  }]))).rejects.toMatchObject({ code: "limit" });
});

export const report: IFinancialReport = {
  month: 10, year: 2026, currency: "CAD", generatedAt: "2026-11-29T20:00:00Z", incomeBasis: "EXPECTED",
  expectedIncomeConfigured: true, transactionCount: 4, grossExpenses: 125, expenseCredits: 10,
  summary: {
    actualIncome: 0, expectedIncome: 300, monthlyIncome: 300, netSpent: 115, netRemaining: 185,
    spentPercentageOfIncome: 0, totalAmount: 115,
  },
  daily: [{ day: 4, grossExpenses: 125, expenseCredits: 10, netSpent: 115 }],
  categories: [{ category: "Food", grossExpenses: 125, expenseCredits: 10, netSpent: 115 }],
  budgets: [{
    id: "budget-secret-id", category: "Food", limit: 100, spent: 115, remaining: -15, utilizationPercentage: 115,
    autoCreated: false, userId: "user-secret-id", date: "2026-11-04", createdAt: "ignored", updatedAt: "ignored",
  }],
  previousPeriod: { year: 2026, month: 9, actualIncome: 0, netSpent: 60, actualIncomeChange: 0,
    netSpentChange: 55, incomeChangePercentage: null, spendingChangePercentage: null },
};

it("projects only current-month aggregate facts and omits report metadata and identifiers", () => {
  const context = JSON.parse(buildBuddyContext(report));
  expect(context).toEqual({
    period: "2026-11", asOf: report.generatedAt, currency: "CAD", incomeBasis: "EXPECTED", transactionCount: 4,
    actualIncome: 0, expectedIncome: 300, grossExpenses: 125, expenseCredits: 10, actualIncomeLessNetSpending: -115, projectedRemainingOnExpectedIncome: 185, netSpent: 115,
    categories: [{ name: "Food", netSpent: 115 }], categoriesTruncated: false,
    budgets: [{ name: "Food", limit: 100, spent: 115, remaining: -15 }], budgetsTruncated: false,
  });
});

it("shares recorded spending and cash flow without implying visibility into unconnected cards", () => {
  const context = JSON.parse(buildBuddyContext({
    ...report, transactionCount: 1, grossExpenses: 20, expenseCredits: 0,
    summary: { ...report.summary, totalAmount: 20, netSpent: 20, netRemaining: 280, actualIncome: 0 },
    categories: [{ category: "Food", grossExpenses: 20, expenseCredits: 0, netSpent: 20 }],
    budgets: [{ ...report.budgets[0], spent: 20, remaining: 80 }],
  }));
  expect(context).toMatchObject({
    actualIncome: 0, netSpent: 20, actualIncomeLessNetSpending: -20,
    budgets: [{ name: "Food", spent: 20, remaining: 80 }],
  });
  expect(BUDDY_INSTRUCTIONS).toContain("unconnected cards may be missing");
});

it("limits category and budget labels and distinguishes absent income from zero", () => {
  const context = JSON.parse(buildBuddyContext({
    ...report, expectedIncomeConfigured: false, incomeBasis: "UNCONFIGURED",
    categories: Array.from({ length: 24 }, (_, n) => ({
      category: "A".repeat(100) + "\n", grossExpenses: n, expenseCredits: 0, netSpent: n,
    })),
    budgets: Array.from({ length: 30 }, (_, n) => ({
      ...report.budgets[0], category: String(n), autoCreated: n === 0, remaining: n,
    })),
  }));
  expect(context.expectedIncome).toBeNull();
  expect(context.projectedRemainingOnExpectedIncome).toBeNull();
  expect(context.categories).toHaveLength(12);
  expect(context.budgets).toHaveLength(12);
  expect(context.categories[0]).toEqual({ name: "A".repeat(64), netSpent: 23 });
  expect(context.budgets[0].name).toBe("1");
  expect(context.categoriesTruncated).toBe(true);
  expect(context.budgetsTruncated).toBe(true);
});

it("streams provisional output and reports whether the final result was shortened", async () => {
  const preview = jest.fn();
  const text = "a".repeat(5_999);
  await expect(readBuddyResponse(body([
    { type: "response.output_text.delta", delta: text },
    { type: "response.output_text.delta", delta: "🙂and more" },
    { type: "response.completed" },
  ]), preview)).resolves.toEqual({ text, truncated: true });
  expect(preview).toHaveBeenCalledWith(text);
});

it("represents net refunds as positive cash flow even when no income is configured", () => {
  const { summary } = report;
  const context = JSON.parse(buildBuddyContext({
    ...report, incomeBasis: "UNCONFIGURED", expectedIncomeConfigured: false,
    summary: { ...summary, actualIncome: 0, netSpent: -12 },
  }));
  expect(context.actualIncomeLessNetSpending).toBe(12);
  expect(context.projectedRemainingOnExpectedIncome).toBeNull();
});
