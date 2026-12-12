import { useCallback, useEffect, useMemo, useState } from "react";
import {
  dismissSeries,
  loadDismissedSeries,
  restoreSeries,
  type DismissalScope,
} from "@/utils/recurring/dismissedSeries";
import { sessionGeneration } from "@/utils/session";

const NO_KEYS: string[] = [];
const NO_CHANGES: ReadonlyMap<string, boolean> = new Map();

interface DismissalChange {
  key: string;
  dismissed: boolean;
  status: "pending" | "saved" | "temporary";
}

interface DismissalState {
  scope: DismissalScope;
  loadedKeys: string[];
  changes: ReadonlyMap<string, boolean>;
  latestChange?: DismissalChange;
}

export function useDismissedBills(userId: string | undefined) {
  const generation = sessionGeneration();
  const scope = useMemo(
    () => userId ? { userId, generation } : null,
    [userId, generation],
  );
  const [state, setState] = useState<DismissalState>();
  const scoped = state?.scope === scope ? state : undefined;

  useEffect(() => {
    if (!scope) return;
    let active = true;
    void loadDismissedSeries(scope).then((loadedKeys) => {
      if (!active || sessionGeneration() !== scope.generation) return;
      setState((previous) => previous?.scope === scope
        ? { ...previous, loadedKeys }
        : { scope, loadedKeys, changes: NO_CHANGES });
    });
    return () => { active = false; };
  }, [scope]);

  const changeDismissal = useCallback((key: string, dismissed: boolean) => {
    if (!scope || sessionGeneration() !== scope.generation) return;
    const latestChange: DismissalChange = { key, dismissed, status: "pending" };
    setState((previous) => {
      const current = previous?.scope === scope ? previous : undefined;
      const changes = new Map(current?.changes);
      changes.set(key, dismissed);
      return {
        scope,
        loadedKeys: current?.loadedKeys ?? NO_KEYS,
        changes,
        latestChange,
      };
    });
    const persist = dismissed ? dismissSeries : restoreSeries;
    void persist(scope, key).then((saved) => {
      if (sessionGeneration() !== scope.generation) return;
      setState((previous) => previous?.latestChange === latestChange
        ? {
            ...previous,
            latestChange: { ...latestChange, status: saved ? "saved" : "temporary" },
          }
        : previous);
    });
  }, [scope]);

  const handleDismissBill = useCallback((key: string) => {
    changeDismissal(key, true);
  }, [changeDismissal]);
  const handleRestoreBill = useCallback((key: string) => {
    changeDismissal(key, false);
  }, [changeDismissal]);

  const dismissedKeys = useMemo(() => {
    if (!scoped) return NO_KEYS;
    const keys = new Set(scoped.loadedKeys);
    for (const [key, dismissed] of scoped.changes) {
      if (dismissed) keys.add(key);
      else keys.delete(key);
    }
    return [...keys];
  }, [scoped]);

  return {
    dismissedKeys,
    latestChange: scoped?.latestChange,
    handleDismissBill,
    handleRestoreBill,
  };
}
