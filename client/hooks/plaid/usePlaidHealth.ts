// ─── usePlaidHealth ──────────────────────────────────────────────────────────
// Single source of truth for Plaid item health: reads the shared plaid slice,
// refreshes the item list, runs the update-mode (re-auth) Plaid Link flow, and
// triggers manual transaction syncs.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  useAppDispatch,
  useAppSelector,
} from "@/hooks/useRedux";
import {
  completeReauth,
  fetchPlaidItems,
  triggerManualSync,
} from "@/store/slices/plaidSlice";
import { plaidAPI } from "@/api/plaid";
import { useThemedAlert } from "@/utils/themedAlert";
import { extractErrorMessage } from "@/utils/extractErrorMessage";
import type { IPlaidItem } from "@/types/plaid/types";

import { sessionGeneration } from "@/utils/session";
import { NativeBankLinkUnavailable, openBankLink, type NativeBankLink } from "@/features/banking/nativeBankLink";
import { plaidNativeBankLink } from "@/features/banking/plaidNativeBankLink";
import type { BankingApi } from "@/features/banking/bankingApi";

export function usePlaidHealth(
  native: NativeBankLink = plaidNativeBankLink,
  banking: Pick<BankingApi, "createUpdateLinkToken"> = plaidAPI,
) {
  const dispatch = useAppDispatch();
  const { showAlert } = useThemedAlert();

  const plaidState = useAppSelector((state) => state.plaid);
  const owner = useAppSelector((state) => state.user.user?.id);
  const items = plaidState.items;
  const syncingItemIds = Array.from(new Set([
    ...plaidState.syncingItemIds,
    ...items.filter((item) => item.syncStatus === "QUEUED" || item.syncStatus === "SYNCING").map((item) => item.id),
  ]));

  /** Re-auth is in flight (update-mode Plaid Link open) for this item id. */
  const [reauthingItemId, setReauthingItemId] = useState<string | null>(null);

  const reauthRequest = useRef(0);
  useEffect(() => {
    setReauthingItemId(null);
    return () => { reauthRequest.current++; };
  }, [owner]);

  /** Items whose bank session expired — drives the persistent repair banner. */
  const reauthItems = items.filter((it) => it.status === "REQUIRES_REAUTH");

  /** Items whose last sync failed — drives the retry warning. */
  const retryableItems = items.filter((it) =>
    it.status !== "REQUIRES_REAUTH"
    && it.syncStatus !== "ACTION_REQUIRED"
    && (it.syncError || it.syncStatus === "FAILED" || it.syncStatus === "RETRYING"),
  );

  /** Newest successful sync across all connections (for "Last synced"). */
  const lastSyncedAt = items.reduce<string | null>((latest, item) => {
    if (!item.lastSyncedAt) return latest;
    if (latest === null || new Date(item.lastSyncedAt) > new Date(latest)) {
      return item.lastSyncedAt;
    }
    return latest;
  }, null);

  /** Pulls the current item list from the backend. */
  const refreshItems = useCallback(async () => {
    try {
      await dispatch(fetchPlaidItems());
    } catch {
      // Handled by the slice; the UI stays usable and polling will retry.
    }
  }, [dispatch]);

  const hasPendingSync = items.some((item) => item.syncStatus === "QUEUED" || item.syncStatus === "SYNCING");
  useEffect(() => {
    if (!hasPendingSync) return;
    const timer = setInterval(() => { void dispatch(fetchPlaidItems()); }, 5000);
    return () => clearInterval(timer);
  }, [dispatch, hasPendingSync]);

  /**
   * Runs the update-mode Plaid Link flow for an item that needs re-auth.
   *
   * The backend returns an update link_token that re-uses the existing
   * access_token — the access token does NOT change, so on success we simply
   * call /items/reauth-complete (which clears the flag and syncs) instead of
   * exchanging a public token.
   */
  const openReauth = useCallback(
    async (item: IPlaidItem) => {
      const generation = sessionGeneration();
      const request = ++reauthRequest.current;
      const current = () => generation === sessionGeneration() && request === reauthRequest.current;
      setReauthingItemId(item.id);
      try {
        await openBankLink(native, async () => {
          const response = await banking.createUpdateLinkToken(item.id);
          const token = response?.data?.linkToken;
          if (!token) throw new Error("Plaid could not create an update link token.");
          return token;
        }, current, async () => {
          try {
            await dispatch(completeReauth(item.id)).unwrap();
            if (current()) await dispatch(fetchPlaidItems());
          } catch (error) {
            if (current()) showAlert({
              title: "Reconnect Incomplete",
              message: extractErrorMessage(error, "We couldn't finish reconnecting your bank."),
            });
          } finally {
            if (current()) setReauthingItemId(null);
          }
        }, () => setReauthingItemId(null));
      } catch (error) {
        if (!current()) return;
        setReauthingItemId(null);
        if (error instanceof NativeBankLinkUnavailable) {
          showAlert({
            title: "Plaid Not Available",
            message: error.missingModule
              ? `Reconnecting needs the native Plaid SDK in this app build. Details: ${error.message}`
              : error.message,
          });
          return;
        }
        showAlert({
          title: "Reconnect Failed",
          message: extractErrorMessage(error, "Failed to start re-authentication."),
        });
      }
    },
    [banking, dispatch, native, showAlert],
  );

  /** Manually triggers a transaction sync and refreshes health once it starts. */
  const retrySync = useCallback(
    async (item: IPlaidItem) => {
      try {
        await dispatch(triggerManualSync(item.id)).unwrap();
        await refreshItems();
      } catch (e) {
        showAlert({
          title: "Sync Failed",
          message: extractErrorMessage(e, "We couldn't start a sync right now."),
        });
      }
    },
    [dispatch, refreshItems, showAlert],
  );

  return {
    items,
    reauthItems,
    retryableItems,
    syncingItemIds,
    reauthingItemId,
    lastSyncedAt,
    isLoading: plaidState.isLoading,
    error: plaidState.error,
    openReauth,
    retrySync,
    refreshItems,
  };
}
