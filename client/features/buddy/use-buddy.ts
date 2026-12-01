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

export function useBuddy(provider: BuddyProvider, generation: number, period: ReturnType<typeof currentBuddyMonth>) {
  const [fetchReport] = financialApi.useLazyGetFinancialReportQuery();
  const [connection, setConnection] = useState<BuddyConnection | null>(null);
  const [operation, setOperation] = useState<Operation | null>("loading");
  const [diagnostic, setDiagnostic] = useState<BuddyError["diagnostic"]>();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [sharing, setSharing] = useState(false);
  const sharingAllowed = useRef(false);
  const [messages, setMessages] = useState<BuddyMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [preview, setPreview] = useState("");
  const [models, setModels] = useState<BuddyModel[]>([]);
  const [model, setModel] = useState<string>();
  const active = useRef<{ controller: AbortController; kind: Operation } | null>(null);
  const mounted = useRef(false);
  const isCurrent = () => mounted.current && sessionGeneration() === generation;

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
        setConnection(value);
        if (value.status === "connected") {
          const available = await provider.models(controller.signal);
          if (live()) applyModels(available);
        }
      } catch (error) {
        if (!live()) return;
        const latest = await provider.connection().catch(() => null);
        if (!live()) return;
        if (latest) setConnection(latest);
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
  }, [applyModels, generation, provider]);

  const clearChat = useCallback(() => {
    sharingAllowed.current = false;
    setSharing(false);
    setMessages([]);
    setDraft("");
    setPendingQuestion("");
    setPreview("");
    setFeedback(null);
    setDiagnostic(undefined);
  }, []);

  useEffect(() => {
    if (active.current?.kind === "replying") active.current.controller.abort();
    clearChat();
  }, [clearChat, period.currentMonth, period.currentYear]);

  function setDisclosure(allowed: boolean) {
    if (!allowed) {
      sharingAllowed.current = false;
      if (active.current?.kind === "replying") active.current.controller.abort();
      clearChat();
      return;
    }
    sharingAllowed.current = true;
    setSharing(true);
  }

  async function run(kind: Operation, action: (signal: AbortSignal) => Promise<void>) {
    if (active.current || !isCurrent() || operation === "loading") return;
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
      if (code === "connect" || code === "authorization" || code === "plan") {
        const value = await provider.connection().catch(() => null);
        if (!isCurrent() || controller.signal.aborted) return;
        if (value) {
          setConnection(value);
          if (value.status !== "connected") {
            clearChat();
            applyModels([]);
          }
        }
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
    setConnection(value);
    applyModels([]);
    if (value.status !== "connected") return;
    const available = await provider.models(signal);
    if (isCurrent() && !signal.aborted) applyModels(available);
  }

  function send() {
    const text = draft.trim();
    if (!sharingAllowed.current || connection?.status !== "connected" || !model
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
        model, messages: history, context: buildBuddyContext(report), signal,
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
    connection, operation, feedback, diagnostic, sharing, messages, draft, pendingQuestion, preview, models, model, setModel,
    setDraft, setSharing: setDisclosure, send, clearChat,
    resetFeedback: () => setFeedback(null),
    cancel: () => active.current?.controller.abort(),
    connect: (add = false) => run("connecting", async (signal) => {
      const value = await provider.connect(signal, add);
      if (add || value.accountId !== connection?.accountId) clearChat();
      await loadConnection(value, signal);
    }),
    selectAccount: (account: string) => run("connecting", async (signal) => {
      clearChat();
      await loadConnection(await provider.selectAccount(account), signal);
    }),
    disconnect: () => run("disconnecting", async (signal) => {
      const result = await provider.disconnect();
      if (!isCurrent()) return;
      clearChat();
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
