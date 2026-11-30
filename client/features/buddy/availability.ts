import apiClient, { type SessionRequestConfig } from "@/config/apiClient";
import { isBuddyBuildEnabled } from "./config";
import { BuddyError } from "./types";

export async function requireBuddyAvailability(generation: number, signal: AbortSignal) {
  if (!isBuddyBuildEnabled) throw new BuddyError("disabled");
  const config: SessionRequestConfig = {
    signal, timeout: 5_000, expectedSessionGeneration: generation,
  };
  const { data } = await apiClient.get<{ enabled: boolean }>("/buddy/availability", config)
    .catch(() => { throw new BuddyError(signal.aborted ? "cancelled" : "disabled"); });
  if (signal.aborted) throw new BuddyError("cancelled");
  if (data?.enabled !== true) throw new BuddyError("disabled");
}
