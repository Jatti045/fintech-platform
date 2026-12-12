import { readEncryptedCache, writeEncryptedCache } from "@/utils/encryptedStorage";
import { getSessionIdentity, withSessionGeneration } from "@/utils/session";

const STORAGE_KEY = "dismissedRecurringSeries";

export interface DismissalScope {
  userId: string;
  generation: number;
}

async function readKeys(userId: string): Promise<string[]> {
  const saved = await readEncryptedCache<unknown>(userId, STORAGE_KEY, {
    propagateStorageErrors: true,
  });
  return Array.isArray(saved) ? saved.filter((key) => typeof key === "string") : [];
}

async function withDismissalScope<T>(
  scope: DismissalScope,
  operation: (userId: string) => Promise<T>,
): Promise<T | undefined> {
  const identity = await getSessionIdentity();
  if (identity?.userId !== scope.userId || identity.generation !== scope.generation) {
    return undefined;
  }
  return withSessionGeneration(scope.generation, () => operation(scope.userId));
}

export async function loadDismissedSeries(scope: DismissalScope): Promise<string[]> {
  try {
    return (await withDismissalScope(scope, readKeys)) ?? [];
  } catch {
    return [];
  }
}

export async function dismissSeries(scope: DismissalScope, key: string): Promise<void> {
  try {
    await withDismissalScope(scope, async (userId) => {
      const keys = await readKeys(userId);
      if (!keys.includes(key)) {
        await writeEncryptedCache(userId, STORAGE_KEY, [...keys, key]);
      }
    });
  } catch {
    // Keep the dismissal for this view when local persistence is unavailable.
  }
}
