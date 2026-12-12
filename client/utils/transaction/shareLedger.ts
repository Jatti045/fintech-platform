import apiClient, { type SessionRequestConfig } from "@/config/apiClient";

export async function shareLedger(from: string, through: string, generation: number, active: () => boolean) {
  const sharing = await import("expo-sharing");
  const { File, Paths } = await import("expo-file-system");
  if (!active() || !(await sharing.isAvailableAsync())) throw new Error("Sharing unavailable");
  const config: SessionRequestConfig = {
    expectedSessionGeneration: generation, responseType: "text", params: {from, through},
  };
  const {data} = await apiClient.get<string>("/transactions/export", config);
  if (!active() || !data.startsWith("id,date_utc,")) return;
  const file = new File(Paths.cache, `transactions-${Date.now()}.csv`);
  try {
    file.write(data);
    if (active()) await sharing.shareAsync(file.uri, {mimeType:"text/csv", UTI:"public.comma-separated-values-text"});
  } finally {
    if (file.exists) file.delete();
  }
}
