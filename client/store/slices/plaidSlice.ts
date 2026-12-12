// ─── Plaid Slice ─────────────────────────────────────────────────────────────
// Holds the user's linked Plaid items and their health (status, syncError,
// lastSyncedAt). Consumed by the global re-auth/sync-warning banners and the
// bank-connections screen. Item state is fetched from the backend rather than
// held in memory, so banner visibility stays correct across syncs/webhooks.

import { createAsyncThunk, createSlice, PayloadAction, type ThunkDispatch, type UnknownAction } from "@reduxjs/toolkit";
import api from "@/store/api/apiSlice";
import { plaidAPI } from "@/api/plaid";
import type { IPlaidItem, PlaidItemStatus } from "@/types/plaid/types";
import { extractErrorMessage } from "@/utils/extractErrorMessage";
import { logger } from "@/utils/logger";
import { sessionGeneration } from "@/utils/session";
import { resetLedgerPages } from "@/store/api/apiSlice";

export interface PlaidState {
  items: IPlaidItem[];
  isLoading: boolean;
  /** Item ids (internal ids) currently running a background sync. */
  syncingItemIds: string[];
  /** Internal item id currently mid re-auth flow, or null. */
  reauthingItemId: string | null;
  error: string | null;
  lastFetchedAt: string | null;
  fetchRequestId: string | null;
  repairRequestId: string | null;
  ledgerRefresh: { requestId: string; status: "refreshing" | "updated" | "failed" } | null;
}

const initialState: PlaidState = {
  items: [],
  isLoading: false,
  syncingItemIds: [],
  reauthingItemId: null,
  error: null,
  lastFetchedAt: null,
  fetchRequestId: null,
  repairRequestId: null,
  ledgerRefresh: null,
};

/** Refreshes the user's linked bank connections (status, sync health). */
const fetchItemsRequest = createAsyncThunk(
  "plaid/fetchItems",
  async (_, { rejectWithValue, getState, dispatch, requestId }) => {
    const generation = sessionGeneration();
    try {
      const previous = (getState() as { plaid?: { items: IPlaidItem[] } }).plaid?.items ?? [];
      const response = await plaidAPI.fetchItems();
      const current = (getState() as { plaid?: PlaidState }).plaid?.fetchRequestId;
      if (generation === sessionGeneration() && current === requestId
        && response.data.items.some((item) => {
          const next = Date.parse(item.lastSyncedAt ?? "");
          const before = Date.parse(previous.find((old) => old.id === item.id)?.lastSyncedAt ?? "");
          return Number.isFinite(next) && (!Number.isFinite(before) || next > before);
        })) {
        dispatch(plaidSlice.actions.ledgerRefreshStarted(requestId));
        dispatch(api.util.invalidateTags(["Summary", "Budgets", "Categories", "Recurring", "Suggestions"]));
        void dispatch(resetLedgerPages()).then((results) => {
          if (generation === sessionGeneration()) {
            const successful = results.every((result) => !result?.isError);
            dispatch(plaidSlice.actions.ledgerRefreshFinished({ requestId, successful }));
          }
        });
      }
      return response.data.items;
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Failed to load bank connections"),
      );
    }
  },

);

type StatusDispatch = ThunkDispatch<unknown, unknown, UnknownAction>;
type StatusRequest = ReturnType<ReturnType<typeof fetchItemsRequest>>;
const activeStatusRequests = new WeakMap<StatusDispatch, {
  generation: number;
  request: StatusRequest;
}>();

/** Shares an in-flight status read. A completed bank mutation requests a new read after it. */
const fetchPlaidItemsOnce = () => async (dispatch: StatusDispatch) => {
  const generation = sessionGeneration();
  const active = activeStatusRequests.get(dispatch);
  if (active?.generation === generation) return active.request;

  const request = dispatch(fetchItemsRequest());
  activeStatusRequests.set(dispatch, { generation, request });
  try {
    return await request;
  } finally {
    if (activeStatusRequests.get(dispatch)?.request === request) activeStatusRequests.delete(dispatch);
  }
};

export const fetchPlaidItems = (options?: { afterMutation: true }) =>
  async (dispatch: StatusDispatch) => {
    const generation = sessionGeneration();
    const active = activeStatusRequests.get(dispatch);
    if (options?.afterMutation && active?.generation === generation) {
      const result = await active.request;
      if (generation !== sessionGeneration()) return result;
    }
    return dispatch(fetchPlaidItemsOnce());
  };

/** Marks an item ACTIVE again after the user completes update mode. */
export const completeReauth = createAsyncThunk(
  "plaid/reauthComplete",
  async (itemId: string, { rejectWithValue }) => {
    try {
      const response = await plaidAPI.reauthComplete(itemId);
      if (!response.success) {
        throw new Error(response.message || "Failed to complete reauthentation");
      }
      return itemId;
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Failed to complete re-authentication"),
      );
    }
  },
);

/** Requests an on-demand transaction sync for the given item. */
export const triggerManualSync = createAsyncThunk(
  "plaid/manualSync",
  async (itemId: string, { rejectWithValue }) => {
    try {
      const response = await plaidAPI.triggerManualSync(itemId);
      if (!response.success) {
        throw new Error(response.message || "Failed to start sync");
      }
      return itemId;
    } catch (error: unknown) {
      return rejectWithValue(
        extractErrorMessage(error, "Failed to start sync"),
      );
    }
  },
);

const plaidSlice = createSlice({
  name: "plaid",
  initialState,
  reducers: {
    ledgerRefreshStarted: (state, action: PayloadAction<string>) => {
      state.ledgerRefresh = { requestId: action.payload, status: "refreshing" };
    },
    ledgerRefreshFinished: (state, action: PayloadAction<{ requestId: string; successful: boolean }>) => {
      if (state.ledgerRefresh?.requestId === action.payload.requestId) {
        state.ledgerRefresh.status = action.payload.successful ? "updated" : "failed";
      }
    },
    /** Optimistically update a single item's health fields from the client. */
    patchPlaidItem: (
      state,
      action: PayloadAction<{ id: string; patch: Partial<IPlaidItem> }>,
    ) => {
      const item = state.items.find((it) => it.id === action.payload.id);
      if (item) {
        Object.assign(item, action.payload.patch);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchItemsRequest.pending, (state, action) => {
        state.fetchRequestId = action.meta.requestId;
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchItemsRequest.fulfilled, (state, action) => {
        if (state.fetchRequestId !== action.meta.requestId) return;
        state.fetchRequestId = null;
        state.isLoading = false;
        state.items = action.payload;
        state.lastFetchedAt = new Date().toISOString();
        // Drop sync markers for items no longer present (e.g. disconnected).
        state.syncingItemIds = state.syncingItemIds.filter((id) =>
          action.payload.some((it) => it.id === id),
        );
        if (state.reauthingItemId
          && !action.payload.some((it) => it.id === state.reauthingItemId)) {
          state.reauthingItemId = null;
        }
      })
      .addCase(fetchItemsRequest.rejected, (state, action) => {
        if (state.fetchRequestId !== action.meta.requestId) return;
        state.fetchRequestId = null;
        state.isLoading = false;
        state.error = (action.payload as string) || "Failed to load bank connections";
        logger.error("plaidSlice", state.error);
      })
      .addCase(completeReauth.pending, (state, action) => {
        state.repairRequestId = action.meta.requestId;
        state.reauthingItemId = action.meta.arg ?? null;
      })
      .addCase(completeReauth.fulfilled, (state, action) => {
        if (state.repairRequestId !== action.meta.requestId) return;
        state.repairRequestId = null;
        state.reauthingItemId = null;
        const item = state.items.find((it) => it.id === action.payload);
        if (item) {
          item.status = "ACTIVE" as PlaidItemStatus;
          item.reauthRequestedAt = null;
        }
      })
      .addCase(completeReauth.rejected, (state, action) => {
        if (state.repairRequestId !== action.meta.requestId) return;
        state.repairRequestId = null;
        state.reauthingItemId = null;
      })
      .addCase(triggerManualSync.pending, (state, action) => {
        const id = action.meta.arg ?? null;
        if (id && !state.syncingItemIds.includes(id)) {
          state.syncingItemIds.push(id);
        }
      })
      .addCase(triggerManualSync.fulfilled, (state, action) => {
        state.syncingItemIds = state.syncingItemIds.filter(
          (id) => id !== action.payload,
        );
      })
      .addCase(triggerManualSync.rejected, (state, action) => {
        state.syncingItemIds = state.syncingItemIds.filter(
          (id) => id !== action.meta.arg,
        );
      });
  },
});

export const { patchPlaidItem, ledgerRefreshFinished } = plaidSlice.actions;
export default plaidSlice.reducer;