import { useCallback, useEffect, useMemo, useState } from "react";
import {
  dismissSeries,
  loadDismissedSeries,
  type DismissalScope,
} from "@/utils/recurring/dismissedSeries";
import { sessionGeneration } from "@/utils/session";

const NO_KEYS: string[] = [];

export function useDismissedBills(userId: string | undefined) {
  const generation = sessionGeneration();
  const scope = useMemo(
    () => userId ? { userId, generation } : null,
    [userId, generation],
  );
  const [state, setState] = useState<{ scope: DismissalScope; keys: string[] }>();

  useEffect(() => {
    if (!scope) return;
    let active = true;
    void loadDismissedSeries(scope).then((keys) => {
      if (!active || sessionGeneration() !== scope.generation) return;
      setState((previous) => ({
        scope,
        keys: previous?.scope === scope
          ? [...new Set([...keys, ...previous.keys])]
          : keys,
      }));
    });
    return () => { active = false; };
  }, [scope]);

  const handleDismissBill = useCallback((key: string) => {
    if (!scope || sessionGeneration() !== scope.generation) return;
    setState((previous) => {
      const keys = previous?.scope === scope ? previous.keys : NO_KEYS;
      return { scope, keys: keys.includes(key) ? keys : [...keys, key] };
    });
    void dismissSeries(scope, key);
  }, [scope]);

  return {
    dismissedKeys: state?.scope === scope ? state.keys : NO_KEYS,
    handleDismissBill,
  };
}
