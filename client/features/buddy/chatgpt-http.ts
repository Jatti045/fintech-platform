import { fetch } from "expo/fetch";
import { OPENAI_ISSUER } from "./chatgpt-oidc";
import { BuddyError } from "./types";

export const form = (fields: Record<string, string>) => new URLSearchParams(fields).toString();

export async function withTimeout<T>(
  signal: AbortSignal | undefined,
  ms: number,
  action: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  if (signal?.aborted) throw new BuddyError("cancelled");
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort);
  const timeout = setTimeout(abort, ms);
  try {
    return await action(controller.signal);
  } catch (error) {
    if (signal?.aborted) throw new BuddyError("cancelled");
    if (error instanceof BuddyError) throw error;
    throw new BuddyError("temporary");
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

export async function readJson<T>(response: { text(): Promise<string> }, maxLength = 120_000): Promise<T> {
  const text = await response.text();
  try {
    if (text.length > maxLength) throw new Error();
    return JSON.parse(text) as T;
  } catch {
    throw new BuddyError("response");
  }
}

async function retryTransient(request: () => ReturnType<typeof fetch>, signal: AbortSignal) {
  const first = await request().catch(() => null);
  if (signal.aborted || (first && first.status !== 429 && first.status < 500)) return first;
  await new Promise((resolve) => setTimeout(resolve, 200));
  return signal.aborted ? null : request().catch(() => null);
}

export async function revokeChatGptGrants(grants: { clientId: string; refresh: string }[]): Promise<boolean> {
  if (!grants.length) return true;
  try {
    return await withTimeout(undefined, 8_000, async (signal) => {
      const discovery = await retryTransient(
        () => fetch(`${OPENAI_ISSUER}/.well-known/openid-configuration`, { redirect: "error", signal }),
        signal,
      );
      if (!discovery?.ok) return false;
      const metadata = await readJson<{ issuer?: string; revocation_endpoint?: string }>(discovery);
      const endpoint = metadata.revocation_endpoint;
      // Only send the renewable credential to a discovery endpoint on the pinned issuer.
      if (metadata.issuer !== OPENAI_ISSUER || !endpoint?.startsWith(`${OPENAI_ISSUER}/api/accounts/oauth/`)
        || !/^[a-z-]+$/.test(endpoint.slice(`${OPENAI_ISSUER}/api/accounts/oauth/`.length))) return false;

      const results = await Promise.all(grants.map(async ({ clientId, refresh }) => {
        const result = await retryTransient(() => fetch(endpoint, {
          method: "POST", redirect: "error", signal,
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: form({ client_id: clientId, token: refresh, token_type_hint: "refresh_token" }),
        }), signal);
        return result?.ok === true;
      }));
      return results.every(Boolean);
    });
  } catch {
    return false;
  }
}
