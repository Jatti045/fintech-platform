import React from "react";
import renderer, { act } from "react-test-renderer";
import { currentBuddyMonth, useBuddy } from "@/features/buddy/use-buddy";
import type { BuddyProvider } from "@/features/buddy/types";
import { sessionGeneration } from "@/utils/session";

const fetchReport = jest.fn();
jest.mock("@/store/api/apiSlice", () => ({
  api: { useLazyGetFinancialReportQuery: () => [fetchReport] },
}));
jest.mock("@/utils/session", () => ({ sessionGeneration: jest.fn(() => 1) }));

const period = currentBuddyMonth();
const report = {
  month: period.currentMonth, year: period.currentYear, currency: "CAD", transactionCount: 2,
  incomeBasis: "ACTUAL", expectedIncomeConfigured: false, grossExpenses: 45, expenseCredits: 5,
  summary: { actualIncome: 100, netSpent: 40, netRemaining: 60 }, categories: [], budgets: [],
};

let tree: renderer.ReactTestRenderer;
let buddy: ReturnType<typeof useBuddy>;
const provider: jest.Mocked<BuddyProvider> = {
  connection: jest.fn(),
  connect: jest.fn(),
  reply: jest.fn(),
  models: jest.fn(),
  selectAccount: jest.fn(),
  disconnect: jest.fn(),
};

function Harness({ month = period }: { month?: typeof period }) {
  buddy = useBuddy(provider, 1, month);
  return null;
}

async function render() {
  await act(async () => { tree = renderer.create(<Harness />); });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(sessionGeneration).mockReturnValue(1);
  provider.connection.mockResolvedValue({ status: "connected", accounts: [] });
  provider.models.mockResolvedValue([{ id: "test", label: "Test" }]);
  provider.reply.mockResolvedValue({ text: "Your tracked expenses total CAD 40.", truncated: false });
  fetchReport.mockReturnValue({ unwrap: () => Promise.resolve(report) });
});

afterEach(() => {
  if (tree) act(() => tree.unmount());
});

it("honors explicit consent, sends the right period, and clears history with a new chat", async () => {
  await render();
  act(() => buddy.setDraft("How much did I spend?"));
  await act(async () => { await buddy.send(); });
  expect(fetchReport).not.toHaveBeenCalled();
  expect(provider.reply).not.toHaveBeenCalled();

  act(() => buddy.setSharing(true));
  await act(async () => { await buddy.send(); });
  expect(fetchReport).toHaveBeenCalledWith(period, false);
  expect(provider.reply).toHaveBeenCalledWith(expect.objectContaining({
    messages: [{ role: "user", content: "How much did I spend?" }],
    context: expect.stringContaining('"netSpent":40'),
  }));
  expect(buddy.messages.map(({ role }) => role)).toEqual(["user", "assistant"]);
  expect(buddy.draft).toBe("");

  act(() => buddy.clearChat());
  expect(buddy.sharing).toBe(false);
  expect(buddy.messages).toEqual([]);
});

it("keeps a draft when the report fails and never sends context from another month", async () => {
  fetchReport.mockReturnValue({ unwrap: () => Promise.resolve({ ...report, month: (report.month + 1) % 12 }) });
  await render();
  act(() => { buddy.setSharing(true); buddy.setDraft("How much?"); });
  await act(async () => { await buddy.send(); });
  expect(provider.reply).not.toHaveBeenCalled();
  expect(buddy.feedback).toBe("financial_report");
  expect(buddy.draft).toBe("How much?");
});

it("does not append a response from an inactive Fundleaf session", async () => {
  provider.reply.mockImplementation(async () => {
    jest.mocked(sessionGeneration).mockReturnValue(2);
    return { text: "Sensitive reply", truncated: false };
  });
  await render();
  act(() => { buddy.setSharing(true); buddy.setDraft("How much?"); });
  await act(async () => { await buddy.send(); });
  expect(buddy.messages).toEqual([]);
});

it("withdraws consent while receiving a reply, clears it, and ignores late data", async () => {
  let finish!: () => void;
  provider.reply.mockImplementation(({ signal, onPreview }) => new Promise((resolve) => {
    onPreview?.("Partial reply");
    finish = () => {
      expect(signal.aborted).toBe(true);
      onPreview?.("Late partial");
      resolve({ text: "Late reply", truncated: false });
    };
  }));
  await render();
  act(() => { buddy.setSharing(true); buddy.setDraft("How much?"); });
  await act(async () => { void buddy.send(); });
  expect(buddy.preview).toBe("Partial reply");
  act(() => buddy.setSharing(false));
  expect(buddy.preview).toBe("");
  expect(buddy.sharing).toBe(false);
  await act(async () => { finish(); });
  expect(buddy.messages).toEqual([]);
  expect(buddy.draft).toBe("");
});

it("cancels the old month’s reply and resets consent when the active month rolls over", async () => {
  let finish!: () => void;
  provider.reply.mockImplementation(({ signal, onPreview }) => new Promise(resolve => {
    onPreview?.("Previous month’s reply");
    finish = () => {
      expect(signal.aborted).toBe(true);
      resolve({ text: "Late reply", truncated: false });
    };
  }));
  await render();
  act(() => { buddy.setSharing(true); buddy.setDraft("How much?"); });
  await act(async () => { void buddy.send(); });
  expect(buddy.preview).toBe("Previous month’s reply");

  const next = new Date(Date.UTC(period.currentYear, period.currentMonth + 1));
  act(() => tree.update(<Harness month={{ currentMonth: next.getUTCMonth(), currentYear: next.getUTCFullYear() }} />));
  expect(buddy.sharing).toBe(false);
  expect(buddy.preview).toBe("");
  expect(buddy.draft).toBe("");
  await act(async () => { finish(); });
  expect(buddy.messages).toEqual([]);
});
