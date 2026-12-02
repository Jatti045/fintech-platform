import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { readEncryptedCache, removeEncryptedCacheEntry, writeEncryptedCache } from "@/utils/encryptedStorage";
import { sessionGeneration } from "@/utils/session";

import { BUDDY_CONSENT_WITNESS } from "@/constants/storageKeys";

// The session owns one selected grant. The keychain witness contains only a random nonce or "off".
const CONSENT_ENTRY = "buddy-monthly-summary-sharing-v2";
const LEGACY_CONSENT_ENTRY = "buddy-monthly-summary-sharing-v1";
const MODEL_ENTRY = "buddy-model-v1:";

export type BuddyScope = { clientId: string; subject: string };
type Consent = BuddyScope & { nonce: string };
type Model = { subject: string; id: string; epoch?: string };
type ModelScope = BuddyScope & { modelEpoch?: string };

type ConsentState = {
  revision: number;
  blocked: boolean;
  cancelReply?: () => void;
};

let generation = -1;
const states = new Map<string, ConsentState>();

export function buddyConsentState(owner: string, expected: number): ConsentState {
  const current = sessionGeneration();
  if (generation !== current) {
    generation = current;
    states.clear();
  }
  if (expected !== current) return { revision: 0, blocked: true };
  let state = states.get(owner);
  if (!state) {
    state = { revision: 0, blocked: false };
    states.set(owner, state);
  }
  return state;
}

export async function readConsent(owner: string, scope: BuddyScope) {
  const [entry, witness] = await Promise.all([
    readEncryptedCache<Consent>(owner, CONSENT_ENTRY),
    SecureStore.getItemAsync(BUDDY_CONSENT_WITNESS).catch(() => null),
  ]);
  return Boolean(entry?.clientId === scope.clientId && entry.subject === scope.subject
    && typeof entry.nonce === "string" && /^[0-9a-f-]{36}$/i.test(entry.nonce) && entry.nonce === witness);
}

function writeWitness(value: string) {
  return SecureStore.setItemAsync(BUDDY_CONSENT_WITNESS, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function writeConsent(owner: string, scope: BuddyScope, canCommit: () => boolean) {
  const nonce = Crypto.randomUUID();
  try {
    // A partial opt-in cannot match the witness from another opt-in or withdrawal.
    await writeEncryptedCache(owner, CONSENT_ENTRY, { ...scope, nonce });
    if (!canCommit()) return false;
    await writeWitness(nonce);
    return true;
  } catch (error) {
    await withdrawConsent(owner).catch(() => undefined);
    throw error;
  }
}

export async function withdrawConsent(owner: string) {
  // Either independent write is enough. Restoration requires both positive records to match.
  const [witness, cache] = await Promise.allSettled([
    writeWitness("off"),
    removeEncryptedCacheEntry(owner, CONSENT_ENTRY).catch(() => writeEncryptedCache(owner, CONSENT_ENTRY, null)),
  ]);
  if (witness.status === "rejected" && cache.status === "rejected") throw witness.reason;
}

export function discardLegacyConsent(owner: string) {
  return removeEncryptedCacheEntry(owner, LEGACY_CONSENT_ENTRY);
}

export async function readModelPreference(owner: string, scope: ModelScope) {
  const saved = await readEncryptedCache<Model>(owner, MODEL_ENTRY + encodeURIComponent(scope.clientId));
  return saved?.subject === scope.subject && saved.epoch === scope.modelEpoch && typeof saved.id === "string" ? saved.id : undefined;
}

export function writeModelPreference(owner: string, scope: ModelScope, id?: string) {
  const entry = MODEL_ENTRY + encodeURIComponent(scope.clientId);
  return id ? writeEncryptedCache(owner, entry, { subject: scope.subject, id, epoch: scope.modelEpoch })
    : removeEncryptedCacheEntry(owner, entry);
}
