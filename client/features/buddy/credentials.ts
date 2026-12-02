import { readEncryptedCache, removeEncryptedCacheEntry, writeEncryptedCache } from "@/utils/encryptedStorage";
import { sessionGeneration, withSessionGeneration } from "@/utils/session";
import { BuddyError, type BuddyStatus } from "./types";

const ENTRY = "buddy-chatgpt-registration-v1";
const SHARING_ENTRY = "buddy-monthly-summary-sharing-v1";

type BuddySharing = { clientId: string; subject: string };

export type BuddyTokens = {
  access: string;
  refresh?: string;
  expiresAt: number;
  refreshAfter: number;
};

export type BuddyRegistration = {
  clientId: string;
  subject?: string;
  email?: string;
  status: BuddyStatus;
  tokens?: BuddyTokens;
  revocationUnconfirmed?: boolean;
};

export type BuddyVault = {
  accounts: BuddyRegistration[];
  selected?: string;
};

const active = new Map<string, { controller: AbortController; done: Promise<unknown> }>();
const exiting = new Map<string, Promise<boolean>>();
const operationKey = (owner: string, generation: number) => `${generation}:${owner}`;

export function requireBuddySession(generation: number, signal?: AbortSignal) {
  if (generation !== sessionGeneration() || signal?.aborted) throw new BuddyError("cancelled");
}

export async function readBuddyVault(owner: string, generation: number): Promise<BuddyVault> {
  requireBuddySession(generation);
  const saved = await readEncryptedCache<BuddyVault | BuddyRegistration>(owner, ENTRY);
  requireBuddySession(generation);
  if (!saved) return { accounts: [] };
  if ("accounts" in saved) return saved;
  return { accounts: [saved], selected: saved.clientId };
}

export function selectedBuddyAccount(vault: BuddyVault) {
  return vault.accounts.find(({ clientId }) => clientId === vault.selected);
}

function sharingScope(account?: BuddyRegistration): BuddySharing | null {
  if (account?.status !== "connected" || !account.tokens || typeof account.subject !== "string" || !account.subject) return null;
  return { clientId: account.clientId, subject: account.subject };
}

export async function readBuddySharing(owner: string, generation: number, account?: BuddyRegistration) {
  const scope = sharingScope(account);
  if (!scope) return false;
  const saved = await readEncryptedCache<BuddySharing>(owner, SHARING_ENTRY);
  requireBuddySession(generation);
  return saved?.clientId === scope.clientId && saved.subject === scope.subject;
}

async function clearBuddySharing(owner: string) {
  try {
    await removeEncryptedCacheEntry(owner, SHARING_ENTRY);
  } catch {
    // Overwrite a previous opt-in if the storage backend cannot remove the entry.
    await writeEncryptedCache(owner, SHARING_ENTRY, null);
  }
}

export async function saveBuddySharing(owner: string, generation: number, accountId: string, allowed: boolean) {
  await withSessionGeneration(generation, async () => {
    const account = selectedBuddyAccount(await readBuddyVault(owner, generation));
    if (!allowed) {
      // A failed credential read must not prevent withdrawal. The session has only one active opt-in.
      if (account && account.clientId !== accountId) throw new BuddyError("cancelled");
      await clearBuddySharing(owner);
      return;
    }
    const scope = sharingScope(account);
    if (!scope || scope.clientId !== accountId) throw new BuddyError("sharing_required");
    await writeEncryptedCache(owner, SHARING_ENTRY, scope);
  });
  requireBuddySession(generation);
}

export async function saveBuddyVault(owner: string, generation: number, vault: BuddyVault) {
  await withSessionGeneration(generation, async () => {
    const previous = sharingScope(selectedBuddyAccount(await readBuddyVault(owner, generation)));
    const next = sharingScope(selectedBuddyAccount(vault));
    if (next && (next.clientId !== previous?.clientId || next.subject !== previous.subject)) {
      await clearBuddySharing(owner);
    }
    try {
      await writeEncryptedCache(owner, ENTRY, vault);
    } finally {
      // On revocation, try both writes so either can prevent reuse of the old consent.
      if (previous && !next) await clearBuddySharing(owner);
    }
  });
  requireBuddySession(generation);
}

export async function runBuddyOperation<T>(
  owner: string,
  generation: number,
  signal: AbortSignal | undefined,
  action: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  requireBuddySession(generation, signal);
  const key = operationKey(owner, generation);
  if (active.has(key) || exiting.has(key)) throw new BuddyError("busy");
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort);
  const done = Promise.resolve().then(() => {
    requireBuddySession(generation, controller.signal);
    return action(controller.signal);
  });
  active.set(key, { controller, done });
  try {
    return await done;
  } finally {
    active.delete(key);
    signal?.removeEventListener("abort", abort);
  }
}

/** The caller invalidates the Fundleaf session and clears device credentials afterward. */
export function revokeBuddyForSessionEnd(owner: string, generation: number): Promise<boolean> {
  const key = operationKey(owner, generation);
  const previous = exiting.get(key);
  if (previous) return previous;
  const revoke = Promise.resolve().then(async () => {
    const operation = active.get(key);
    operation?.controller.abort();
    await operation?.done.catch(() => undefined);
    const vault = await readBuddyVault(owner, generation);
    const grants = vault.accounts.flatMap(account => account.tokens?.refresh
      ? [{ clientId: account.clientId, refresh: account.tokens.refresh }]
      : []);
    const unconfirmed = vault.accounts.some(account =>
      account.revocationUnconfirmed || (account.tokens && !account.tokens.refresh));
    if (!grants.length) return !unconfirmed;
    const { revokeChatGptGrants } = await import("./chatgpt-http");
    return await revokeChatGptGrants(grants) && !unconfirmed;
  }).catch(() => false).finally(() => exiting.delete(key));
  exiting.set(key, revoke);
  return revoke;
}
