import { BuddyError, MAX_REPLY_LENGTH, type BuddyReply } from "./types";

export function responseError(status: number, code?: string): BuddyError {
  if (code === "subscription_sharing_usage_limit_exceeded") return new BuddyError("limit");
  if (code === "subscription_sharing_user_not_eligible") return new BuddyError("plan");
  if (code === "subscription_sharing_invalid_user" || status === 401) return new BuddyError("authorization");
  if (code === "subscription_sharing_usage_unavailable" || code === "subscription_sharing_user_unavailable") {
    return new BuddyError("temporary");
  }
  if (status === 403) return new BuddyError("policy");
  if (status === 429) return new BuddyError("busy");
  return new BuddyError(status >= 500 ? "temporary" : "response");
}

const MAX_STREAM_BYTES = 2_000_000;

/** Accept text only after the provider confirms the entire turn completed. */
export async function readBuddyResponse(
  body: ReadableStream<Uint8Array> | null,
  onPreview?: (text: string) => void,
  signal?: AbortSignal,
): Promise<BuddyReply> {
  if (signal?.aborted) throw new BuddyError("cancelled");
  if (!body) throw new BuddyError("response");
  const reader = body.getReader();
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  signal?.addEventListener("abort", cancel, { once: true });
  const decoder = new TextDecoder("utf-8");
  let bytes = 0;
  let pending = "";
  let answer = "";
  let truncated = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (signal?.aborted) throw new BuddyError("cancelled");
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_STREAM_BYTES) throw new BuddyError("response");
      pending += decoder.decode(value, { stream: true });
      let separator = pending.match(/\r?\n\r?\n/);
      while (separator?.index !== undefined) {
        const frame = pending.slice(0, separator.index);
        pending = pending.slice(separator.index + separator[0].length);
        separator = pending.match(/\r?\n\r?\n/);
        const data = frame.split(/\r?\n/).filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).replace(/^ /, "")).join("\n");
        if (!data || data === "[DONE]") continue;
        let event;
        try { event = JSON.parse(data); } catch { throw new BuddyError("response"); }
        if ((event.type === "response.output_text.delta" || event.type === "response.refusal.delta")
          && typeof event.delta === "string") {
          if (!truncated) {
            const next = answer + event.delta;
            truncated = next.length > MAX_REPLY_LENGTH;
            answer = next.slice(0, MAX_REPLY_LENGTH);
            if (truncated) answer = answer.replace(/[\uD800-\uDBFF]$/, "");
            onPreview?.(answer);
          }
        }
        if (event.type === "response.completed") {
          if (!answer.trim()) throw new BuddyError("response");
          return { text: answer.trim(), truncated };
        }
        if (event.type === "response.failed" || event.type === "response.incomplete" || event.type === "error") {
          throw responseError(0, event.response?.error?.code ?? event.code);
        }
      }
    }
    throw new BuddyError("temporary");
  } finally {
    signal?.removeEventListener("abort", cancel);
    cancel();
    reader.releaseLock();
  }
}
