import { useCallback, useEffect, useRef, useState } from "react";
import { plaidAPI } from "@/api/plaid";
import { api } from "@/store/api/apiSlice";
import { sessionGeneration } from "@/utils/session";
import { extractErrorMessage } from "@/utils/extractErrorMessage";
import type { useThemedAlert } from "@/utils/themedAlert";
import type { useAppDispatch } from "@/hooks/useRedux";
import type { IPlaidItem } from "@/types/plaid/types";
import type { BankingApi } from "@/features/banking/bankingApi";
import { NativeBankLinkUnavailable, openBankLink, type NativeBankLink } from "@/features/banking/nativeBankLink";
import { plaidNativeBankLink } from "@/features/banking/plaidNativeBankLink";

export function useBankConnections(
  userId: string | undefined,
  calendar: { year: number; month: number },
  dispatch: ReturnType<typeof useAppDispatch>,
  showAlert: ReturnType<typeof useThemedAlert>["showAlert"],
  banking: BankingApi = plaidAPI,
  native: NativeBankLink = plaidNativeBankLink,
) {
  // ── bank connection (Plaid Link) state ────────────────────────────────────
  const [bankLinkAllowedUserId, setBankLinkAllowedUserId] = useState<string>();
  const requests = useRef({ capability: 0, link: 0, list: 0 });
  const canConnectBank = !!userId && bankLinkAllowedUserId === userId;
  const [linking, setLinking] = useState(false);
  const [plaidItems, setPlaidItems] = useState<IPlaidItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemsError, setItemsError] = useState(false);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  // The item linked in the most recent Plaid Link flow; drives the
  // post-connection "your transactions are now syncing" dialog.
  const [connectedItem, setConnectedItem] = useState<IPlaidItem | null>(null);

  const loadBankConnectionCapability = useCallback(async () => {
    const request = ++requests.current.capability;
    const generation = sessionGeneration();
    setBankLinkAllowedUserId(undefined);
    if (!userId) return;
    try {
      const capability = await banking.fetchConnectionCapability();
      if (request === requests.current.capability && generation === sessionGeneration()
          && capability.canConnectBank === true) {
        setBankLinkAllowedUserId(userId);
      }
    } catch {
      // Keep new linking unavailable if the capability cannot be loaded.
    }
  }, [banking, userId]);

  useEffect(() => {
    void loadBankConnectionCapability();
  }, [loadBankConnectionCapability]);

  // Load the connected-banks list once on mount (and on pull-to-refresh).
  const loadPlaidItems = useCallback(async () => {
    if (!userId) return;
    const generation = sessionGeneration();
    const request = ++requests.current.list;
    const current = () => request === requests.current.list && generation === sessionGeneration();
    setLoadingItems(true);
    setItemsError(false);
    try {
      const response = await banking.fetchItems();
      if (current()) setPlaidItems(response?.data?.items ?? []);
    } catch {
      if (current()) setItemsError(true);
    } finally {
      if (current()) setLoadingItems(false);
    }
  }, [banking, userId]);

  useEffect(() => {
    setPlaidItems([]);
    setConnectedItem(null);
    setLinking(false);
    setLoadingItems(false);
    setItemsError(false);
    setDisconnectingId(null);
    void loadPlaidItems();
    const active = requests.current;
    return () => {
      active.list++;
      active.link++;
      active.capability++;
    };
  }, [loadPlaidItems]);

  // ── bank connection (Plaid Link) flow ─────────────────────────────────────
  const showPrivateBankLinking = (error: unknown) => {
    if ((error as { status?: number } | null)?.status !== 403) return false;
    requests.current.capability++;
    setBankLinkAllowedUserId(undefined);
    showAlert({ title: "Bank linking is currently private." });
    return true;
  };

  const handleLinkBank = async () => {
    if (!canConnectBank || linking) return;
    const generation = sessionGeneration();
    const request = ++requests.current.link;
    const current = () => request === requests.current.link && generation === sessionGeneration();
    setLinking(true);
    try {
      const exchange = async (publicToken: string, canRetry: boolean) => {
        if (!current()) return;
        setLinking(true);
        try {
          const exchangeResponse = await banking.exchangePublicToken(publicToken);
          if (!current()) return;
          // Immediately surface the newly connected bank in the list.
          const item = exchangeResponse?.data?.item;
          if (item) {
            setPlaidItems((prev) =>
              prev.some((existing) => existing.id === item.id)
                ? prev
                : [item, ...prev],
            );
            // Surface the post-connection dialog. This is shown EVERY time a
            // new bank is connected — not just the first one.
            setConnectedItem(item);
          }
          // Surface newly-synced transactions for the selected month:
          // invalidate the month tags so RTK Query refetches the
          // transactions, budgets and financial summary.
          const monthTag = { year: calendar.year, month: calendar.month };
          dispatch(
            api.util.invalidateTags([
              {
                type: "Transactions",
                id: `${monthTag.year}-${monthTag.month}`,
              },
              { type: "Budgets", id: `${monthTag.year}-${monthTag.month}` },
              { type: "Categories", id: `${monthTag.year}-${monthTag.month}` },
              { type: "Summary", id: `${monthTag.year}-${monthTag.month}` },
            ]),
          );
        } catch (e) {
          if (!current()) return;
          if (showPrivateBankLinking(e)) return;
          void loadPlaidItems();
          showAlert({
            title: "Bank connection could not be confirmed",
            message: extractErrorMessage(e, "Check your connected banks before starting a new connection."),
            buttons: canRetry ? [
              { text: "Close", style: "cancel" },
              { text: "Check again", onPress: () => { void exchange(publicToken, false); } },
            ] : undefined,
          });
        } finally {
          if (current()) setLinking(false);
        }
      };
      await openBankLink(native, async () => {
        const response = await banking.createLinkToken();
        const token = response?.data?.linkToken;
        if (!token) throw new Error("Plaid could not create a link token.");
        return token;
      }, current, (token) => exchange(token, true), () => setLinking(false));
    } catch (e) {
      if (!current()) return;
      setLinking(false);
      if (e instanceof NativeBankLinkUnavailable) {
        showAlert({
          title: e.missingModule ? "Plaid Not Linked" : "Plaid Not Available",
          message: e.missingModule
            ? `Bank linking needs the native Plaid SDK in this app build. Details: ${e.message}`
            : e.message,
        });
        return;
      }
      if (showPrivateBankLinking(e)) return;
      showAlert({
        title: "Connection Failed",
        message: extractErrorMessage(e, "Failed to start bank connection."),
      });
    }
  };

  // ── disconnect a connected bank ──────────────────────────────────────────
  // Performs the DELETE after the user confirms in the themed alert.
  const disconnectBank = useCallback(
    async (item: IPlaidItem) => {
      const generation = sessionGeneration();
      setDisconnectingId(item.id);
      try {
        const response = await banking.disconnectItem(item.id);
        if (generation !== sessionGeneration()) return;
        if (response?.success) {
          setPlaidItems((prev) => prev.filter((it) => it.id !== item.id));
          showAlert({
            title: "Bank Disconnected",
            message: `${item.institutionName || "Bank"} has been disconnected from your account.`,
          });
        } else {
          showAlert({
            title: "Disconnect Failed",
            message: response?.message || "Failed to disconnect the bank.",
          });
        }
      } catch (e) {
        if (generation !== sessionGeneration()) return;
        showAlert({
          title: "Disconnect Failed",
          message: extractErrorMessage(e, "Failed to disconnect the bank."),
        });
      } finally {
        if (generation === sessionGeneration()) setDisconnectingId(null);
      }
    },
    [banking, showAlert],
  );

  const handleDisconnectBank = useCallback(
    (item: IPlaidItem) => {
      const name = item.institutionName || "Bank";
      const generation = sessionGeneration();
      showAlert({
        title: "Disconnect Bank?",
        message: `Disconnect ${name}? Your already-synced transactions will remain in Fundleaf.`,
        buttons: [
          { text: "Cancel", style: "cancel" },
          {
            text: "Disconnect",
            style: "destructive",
            onPress: () => {
              if (generation === sessionGeneration()) void disconnectBank(item);
            },
          },
        ],
      });
    },
    [showAlert, disconnectBank],
  );


  const refreshBankConnections = useCallback(async () => {
    await Promise.all([loadPlaidItems(), loadBankConnectionCapability()]);
  }, [loadPlaidItems, loadBankConnectionCapability]);

  return {
    canConnectBank, linking, handleLinkBank, plaidItems, loadingItems, itemsError,
    retryItems: loadPlaidItems, disconnectingId, handleDisconnectBank,
    connectedItem, setConnectedItem, refreshBankConnections,
  };
}
