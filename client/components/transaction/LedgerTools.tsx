import React, { useEffect, useRef, useState } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import FundleafSheet from "@/components/sheets/FundleafSheet";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { useAppDispatch, useTheme } from "@/hooks/useRedux";
import { api, resetLedgerPages } from "@/store/api/apiSlice";
import type { IBudget } from "@/types/budget/types";
import { formatCurrency } from "@/utils/helper";
import apiClient, { type SessionRequestConfig } from "@/config/apiClient";
import { sessionGeneration } from "@/utils/session";
import { shareLedger } from "@/utils/transaction/shareLedger";

type Candidate = {
  id: string; revision: string; date: string; name: string; category: string;
  amount: number; currency: string; budget: string | null; budgetId: string | null;
};

type Props = {
  month: number; year: number; budgets: IBudget[];
  mode: "export" | "review"; close: () => void;
};

export default function LedgerTools({month, year, budgets, mode, close}: Props) {
  const { THEME } = useTheme();
  const dispatch = useAppDispatch();
  const first = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  const [from, setFrom] = useState(first);
  const [through, setThrough] = useState(new Date(Date.UTC(year, month+1, 0)).toISOString().slice(0, 10));
  const [rows, setRows] = useState<Candidate[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(mode === "review");
  const alive = useRef(true);
  const [generation] = useState(sessionGeneration);
  const pending = useRef(false);
  const budget = budgets.find(b => b.id === target);
  const selected = rows.filter(row => ids.includes(row.id));
  const active = () => alive.current && generation === sessionGeneration();

  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    if (mode === "review") {
      const config: SessionRequestConfig = { params: { month: first }, signal: controller.signal, expectedSessionGeneration: generation };
      apiClient.get<Candidate[]>("/transactions/review", config).then(({data}) => {
        if (controller.signal.aborted) return;
        setRows(data);
        if (!data.length) setMessage("No eligible imports for this month.");
      }).catch(() => {
        if (!controller.signal.aborted) setMessage("Could not load imports. Close and reopen to retry.");
      }).finally(() => { if (!controller.signal.aborted) setBusy(false); });
    }
    return () => { alive.current = false; controller.abort(); };
  }, [mode, first, generation]);

  const submit = async () => {
    if (!active() || pending.current || busy) return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (mode === "export") {
        await shareLedger(from, through, generation, active);
      } else if (budget && selected.length) {
        const config: SessionRequestConfig = { expectedSessionGeneration: generation };
        await apiClient.post("/transactions/review", {
          month: first, budgetId: budget.id, category: budget.category,
          rows: selected.map(({id, revision}) => ({id, revision})),
        }, config);
        if (generation !== sessionGeneration()) return;
        dispatch(api.util.invalidateTags(["Summary","Categories","Budgets","Suggestions","Recurring","Transactions"]));
        await dispatch(resetLedgerPages([{ month, year }]));
        if (active()) close();
      }
    } catch {
      if (active()) setMessage(mode === "export"
        ? "Export unavailable. Check dates, shorten the range or try a device with sharing enabled."
        : "Could not confirm changes. Close and reopen to check the latest imports before retrying.");
    } finally {
      pending.current = false;
      if (active()) setBusy(false);
    }
  };
  const body = [TYPE.body, {color: THEME.textPrimary}];
  const option = (label: string, checked: boolean, onPress: () => void, key: string) => (
    <TouchableOpacity key={key} accessibilityRole="checkbox" accessibilityState={{checked}}
      disabled={busy} onPress={onPress} style={{minHeight: BRAND.touchTarget, justifyContent:"center"}}>
      <Text style={body}>{checked ? "☑ " : "☐ "}{label}</Text>
    </TouchableOpacity>
  );
  return <FundleafSheet visible title={mode === "export" ? "Export CSV" : "Review imports"}
    onDismiss={close} busy={busy}>
    <View style={{gap: 12, paddingBottom: 24}}>
      {mode === "export" ? <>
        <Text style={body}>All transactions, including transfers. Use UTC dates (YYYY-MM-DD), up to 366 days and 5,000 rows. Share only with a trusted recipient.</Text>
        {[from, through].map((value, i) => <View key={i}>
          <Text style={body}>{i ? "Through (inclusive)" : "From"}</Text>
          <TextInput value={value} onChangeText={i ? setThrough : setFrom} maxLength={10}
            accessibilityLabel={i ? "Through date" : "From date"}
            style={[TYPE.body, {color: THEME.textPrimary, padding: 12, borderColor: THEME.border, borderWidth: 1, borderRadius: 10}]}/>
        </View>)}
      </> : <>
        <Text style={body}>Posted Other and Uncategorized expenses · {first.slice(0,7)}. Select up to 25. Keep intentional Other entries unchecked.</Text>
        {rows.map(row => option(`${row.date.slice(0,10)} · ${row.name} · ${formatCurrency(row.amount, row.currency)}\n${row.category} · ${row.budget ?? "No budget"}`,
          ids.includes(row.id), () => setIds(old => old.includes(row.id) ? old.filter(id => id !== row.id) : old.length < 25 ? [...old,row.id] : old), row.id))}
        {rows.length === 100 && <Text style={body}>Latest 100 shown. Reopen after applying to see more.</Text>}
        {selected.length > 0 && <>
          <Text style={body}>Choose a category and budget for these transactions only</Text>
          {!budgets.length && <Text style={body}>Create a budget for this month first.</Text>}
          {budgets.map(b => option(b.category, target === b.id, () => setTarget(b.id), b.id))}
          {budget && <Text style={body}>Preview · {selected.length} to {budget.category}. Signed spending moves from the displayed budgets to {budget.category}. Total spending stays the same.{"\n"}
            {selected.map(r => r.budgetId === target ? r.name + " · no budget change" :
              r.name + " · " + (r.budget ?? "No budget") + " → " + budget.category + " · " + formatCurrency(r.amount, r.currency)).join("\n")}</Text>}
        </>}
      </>}
      {!!message && <Text accessibilityRole="alert" style={body}>{message}</Text>}
      {(mode === "export" || (!!budget && selected.length > 0)) &&
        <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={submit} style={{paddingVertical: 16}}>
          <Text style={[TYPE.body,{color: THEME.primary}]}>{mode === "export" ? "Share CSV" : "Apply selected changes"}</Text>
        </TouchableOpacity>}
      {busy && <Text style={body}>Working…</Text>}
    </View>
  </FundleafSheet>;
}
