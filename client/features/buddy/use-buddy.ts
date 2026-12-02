import { useCallback, useEffect, useRef, useState } from "react";
import { api as financialApi } from "@/store/api/apiSlice";
import { sessionGeneration } from "@/utils/session";
import { buildBuddyContext } from "./month-context";
import {
  BuddyError, MAX_MESSAGES, MAX_QUESTION_LENGTH,
  type BuddyConnection, type BuddyMessage, type BuddyModel, type BuddyProvider,
} from "./types";

export function currentBuddyMonth() {
  const now = new Date();
  return { currentMonth: now.getUTCMonth(), currentYear: now.getUTCFullYear() };
}

type Operation = "loading" | "connecting" | "disconnecting" | "models" | "replying";
type Feedback = BuddyError["code"] | "financial_report" | "remote_revocation";

function sharingChangeAllowed(operation: Operation | null, allowed: boolean) {
  return !operation || (!allowed && (operation === "replying" || operation === "models"));
}

export function useBuddy(provider: BuddyProvider, generation: number, period: ReturnType<typeof currentBuddyMonth>) {
  const [fetchReport] = financialApi.useLazyGetFinancialReportQuery();
  const [connection, setConnection] = useState<BuddyConnection | null>(null);
  const [operation, setOperation] = useState<Operation | null>("loading");
  const [diagnostic, setDiagnostic] = useState<BuddyError["diagnostic"]>();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const sharingAllowed = useRef(false);
  const savingSharing = useRef(false);
  const [sharingPending, setSharingPending] = useState(false);
  const [sharingSaveError, setSharingSaveError] = useState<"enable" | "disable" | null>(null);
  const [messages, setMessages] = useState<BuddyMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [preview, setPreview] = useState("");
  const [models, setModels] = useState<BuddyModel[]>([]);
  const [model, setModel] = useState<string>();
  const active = useRef<{ controller: AbortController; kind: Operation } | null>(null);
  const mounted = useRef(false);
  const isCurrent = () => mounted.current && sessionGeneration() === generation;

  const applyConnection = useCallback((value: BuddyConnection | null) => {
    sharingAllowed.current = value?.status === "connected" && value.sharing;
    setConnection(value);
  }, []);

  function applySharing(allowed: boolean) {
    sharingAllowed.current = allowed;
    setConnection(previous => previous && { ...previous, sharing: allowed });
  }

  const applyModels = useCallback((available: BuddyModel[]) => {
    setModels(available);
    setModel(previous => available.some(({ id }) => id === previous) ? previous
      : available.length === 1 ? available[0].id : undefined);
  }, []);

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    const live = () => !controller.signal.aborted && sessionGeneration() === generation;
    void (async () => {
      try {
        const value = await provider.connection();
        if (!live()) return;
        if (value.status === "connected") {
          const available = await provider.models(controller.signal);
          if (live()) applyModels(available);
        }
        if (live()) applyConnection(value);
      } catch (error) {
        if (!live()) return;
        const latest = await provider.connection().catch(() => null);
        if (!live()) return;
        applyConnection(latest);
        setDiagnostic(error instanceof BuddyError ? error.diagnostic : undefined);
        setFeedback(error instanceof BuddyError ? error.code : "temporary");
      } finally {
        if (live()) setOperation(null);
      }
    })();
    return () => {
      controller.abort();
      mounted.current = false;
      active.current?.controller.abort();
    };
  }, [applyConnection, applyModels, generation, provider]);

  const clearChat = useCallback(() => {
    if (active.current?.kind === "replying") active.current.controller.abort();
    setMessages([]);
    setDraft("");
    setPendingQuestion("");
    setPreview("");
    setFeedback(null);
    setDiagnostic(undefined);
  }, []);

  useEffect(() => {
    clearChat();
  }, [clearChat, period.currentMonth, period.currentYear]);

  function syncConnection(value: BuddyConnection | null) {
    const accountChanged = value?.accountId !== connection?.accountId;
    const disconnected = connection?.status === "connected" && value?.status !== "connected";
    if (accountChanged || disconnected) setSharingSaveError(null);
    if (accountChanged || disconnected || (sharingAllowed.current && !value?.sharing)) clearChat();
    applyConnection(value);
  }

  async function setDisclosure(allowed: boolean) {
    const accountId = connection?.accountId;
    if (!isCurrent() || !accountId || connection.status !== "connected" || savingSharing.current
      || !sharingChangeAllowed(active.current?.kind ?? operation, allowed)) return;
    savingSharing.current = true;
    setSharingPending(true);
    setSharingSaveError(null);
    if (!allowed) {
      applySharing(false);
      clearChat();
    }
    try {
      await provider.setSharing(accountId, allowed);
      if (isCurrent()) applySharing(allowed);
    } catch {
      if (isCurrent()) {
        applySharing(false);
        setSharingSaveError(allowed ? "enable" : "disable");
      }
    } finally {
      savingSharing.current = false;
      if (isCurrent()) setSharingPending(false);
    }
  }

  async function run(kind: Operation, action: (signal: AbortSignal) => Promise<void>) {
    if (active.current || savingSharing.current || !isCurrent() || operation === "loading") return;
    const controller = new AbortController();
    active.current = { controller, kind };
    setOperation(kind);
    setFeedback(null);
    setDiagnostic(undefined);
    try {
      await action(controller.signal);
    } catch (error) {
      if (!isCurrent() || controller.signal.aborted) return;
      const code = error instanceof BuddyError ? error.code : "temporary";
      if (code === "connect" || code === "authorization" || code === "plan"
        || kind === "connecting" || kind === "disconnecting") {
        const value = await provider.connection().catch(() => null);
        if (!isCurrent() || controller.signal.aborted) return;
        syncConnection(value);
        if (value?.status !== "connected" || value.accountId !== connection?.accountId) applyModels([]);
      }
      if (code === "sharing_required") {
        applySharing(false);
        clearChat();
      }
      if (code === "disabled" || code === "model") applyModels([]);
      if (code !== "cancelled") {
        setDiagnostic(error instanceof BuddyError ? error.diagnostic : undefined);
        setFeedback(code);
      }
    } finally {
      if (active.current?.controller === controller) active.current = null;
      if (isCurrent()) {
        setPendingQuestion("");
        setPreview("");
        setOperation(null);
      }
    }
  }

  async function loadConnection(value: BuddyConnection, signal: AbortSignal) {
    if (!isCurrent() || signal.aborted) return;
    syncConnection(value);
    applyModels([]);
    if (value.status !== "connected") return;
    const available = await provider.models(signal);
    if (isCurrent() && !signal.aborted) applyModels(available);
  }

  function send() {
    const text = draft.trim();
    const accountId = connection?.accountId;
    if (!sharingAllowed.current || !accountId || connection.status !== "connected" || !model
      || !text || text.length > MAX_QUESTION_LENGTH || feedback === "limit" || operation) return;
    return run("replying", async (signal) => {
      const allowed = () => isCurrent() && !signal.aborted && sharingAllowed.current;
      setPendingQuestion(text);
      const request = fetchReport(period, false);
      // Cancel only this turn's wait. Other screens can share the report query.
      const report = await new Promise<Awaited<ReturnType<typeof request.unwrap>> | null>((resolve) => {
        const cancel = () => resolve(null);
        signal.addEventListener("abort", cancel);
        void request.unwrap().then(resolve, cancel).finally(() => signal.removeEventListener("abort", cancel));
      });
      if (!allowed()) return;
      const latest = currentBuddyMonth();
      if (!report || report.month !== latest.currentMonth || report.year !== latest.currentYear
        || report.month !== period.currentMonth || report.year !== period.currentYear) {
        setFeedback("financial_report");
        return;
      }
      const question: BuddyMessage = { role: "user", content: text };
      const history = [...messages.slice(-(MAX_MESSAGES - 1)), question];
      const reply = await provider.reply({
        accountId, model, messages: history, context: buildBuddyContext(report), signal,
        onPreview: (output) => { if (allowed()) setPreview(output); },
      });
      if (!allowed()) return;
      setMessages(current => [
        ...current.slice(-38), question, { role: "assistant", content: reply.text, truncated: reply.truncated },
      ]);
      setDraft("");
    });
  }

  return {
    connection, operation, feedback, diagnostic, sharing: connection?.sharing ?? false,
    canChangeSharing: Boolean(connection?.status === "connected" && connection.accountId && !sharingPending
      && sharingChangeAllowed(operation, !connection.sharing)),
    sharingPending, sharingSaveError, messages, draft, pendingQuestion, preview, models, model, setModel,
    setDraft, setSharing: setDisclosure, send, clearChat,
    resetFeedback: () => setFeedback(null),
    cancel: () => active.current?.controller.abort(),
    connect: (add = false) => run("connecting", async (signal) =>
      loadConnection(await provider.connect(signal, add), signal)),
    selectAccount: (account: string) => run("connecting", async (signal) =>
      loadConnection(await provider.selectAccount(account), signal)),
    disconnect: () => run("disconnecting", async (signal) => {
      applySharing(false);
      clearChat();
      const result = await provider.disconnect();
      if (!isCurrent()) return;
      await loadConnection(await provider.connection(), signal);
      if (isCurrent() && !result.revoked) setFeedback("remote_revocation");
    }),
    refreshModels: () => run("models", async (signal) => {
      const available = await provider.models(signal);
      if (isCurrent() && !signal.aborted) applyModels(available);
    }),
    reload: () => run("loading", async (signal) => loadConnection(await provider.connection(), signal)),
  };
}
