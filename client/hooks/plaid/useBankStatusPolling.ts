import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useAppDispatch, useAppSelector } from "@/hooks/useRedux";
import { fetchPlaidItems } from "@/store/slices/plaidSlice";
import { needsSyncAttention } from "./usePlaidHealth";

/** Mounted once by the authenticated tabs layout. */
export function useBankStatusPolling() {
  const dispatch = useAppDispatch();
  const owner = useAppSelector((state) => state.user.user?.id);
  const items = useAppSelector((state) => state.plaid.items);
  const [foreground, setForeground] = useState(() => AppState.currentState !== "background" && AppState.currentState !== "inactive");

  useEffect(() => {
    setForeground(AppState.currentState !== "background" && AppState.currentState !== "inactive");
    const subscription = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (owner && foreground) void dispatch(fetchPlaidItems());
  }, [dispatch, foreground, owner]);

  const hasPendingImport = items.some(
    (item) => item.syncStatus === "QUEUED" || item.syncStatus === "SYNCING",
  );
  const needsAttention = items.some(
    (item) => item.status === "REQUIRES_REAUTH" || needsSyncAttention(item),
  );
  const interval = hasPendingImport ? 5_000 : needsAttention ? 30_000 : null;

  useEffect(() => {
    if (!owner || !foreground || interval === null) return;
    const timer = setInterval(() => {
      void dispatch(fetchPlaidItems());
    }, interval);
    return () => clearInterval(timer);
  }, [dispatch, foreground, interval, owner]);
}
