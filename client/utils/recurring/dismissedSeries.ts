import { Platform } from "react-native";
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

async function setSeriesDismissed(
  scope: DismissalScope,
  key: string,
  dismissed: boolean,
): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    return (await withDismissalScope(scope, async (userId) => {
      const keys = await readKeys(userId);
      if (keys.includes(key) !== dismissed) {
        const next = dismissed ? [...keys, key] : keys.filter((saved) => saved !== key);
        await writeEncryptedCache(userId, STORAGE_KEY, next);
      }
      return true;
    })) ?? false;
  } catch {
    return false;
  }
}

export function dismissSeries(scope: DismissalScope, key: string) {
  return setSeriesDismissed(scope, key, true);
}

export function restoreSeries(scope: DismissalScope, key: string) {
  return setSeriesDismissed(scope, key, false);
}
