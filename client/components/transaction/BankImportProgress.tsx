import React from "react";
import { router } from "expo-router";
import { TouchableOpacity, Text, View } from "react-native";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { useAppSelector, useTheme } from "@/hooks/useRedux";

type Props = {
  ledgerReady: boolean;
  ledgerError: boolean;
  onRefresh: () => Promise<void>;
};

const banks = (count: number) => count === 1 ? "1 bank" : `${count} banks`;

export default function BankImportProgress({ ledgerReady, ledgerError, onRefresh }: Props) {
  const { THEME } = useTheme();
  const plaid = useAppSelector((state) => state.plaid);
  if (!plaid?.items.length) return null;

  let queued = 0;
  let importing = 0;
  let retrying = 0;
  let failed = 0;
  for (const item of plaid.items) {
    if (item.status === "REQUIRES_REAUTH" || item.syncStatus === "ACTION_REQUIRED") failed++;
    else if (item.syncStatus === "SYNCING") importing++;
    else if (item.syncStatus === "QUEUED" || plaid.syncingItemIds.includes(item.id)) queued++;
    else if (item.syncStatus === "RETRYING") retrying++;
    else if (item.syncStatus === "FAILED" || item.syncError) failed++;
  }

  const messages: string[] = [];
  if (importing) messages.push(`Importing transactions from ${banks(importing)}.`);
  if (queued) messages.push(`Import queued for ${banks(queued)}.`);
  if (retrying) messages.push(`Import will retry for ${banks(retrying)}.`);
  if (failed) messages.push(`Check ${banks(failed)} in Profile to resume importing.`);

  const refreshFailed = plaid.ledgerRefresh?.status === "failed" && ledgerError;
  if (refreshFailed) messages.push("Import finished. Refresh transactions to see the latest activity.");
  else if (!messages.length && plaid.ledgerRefresh?.status === "refreshing") {
    messages.push("Import finished. Refreshing transactions…");
  } else if (!messages.length && ledgerReady && plaid.ledgerRefresh?.status === "updated") {
    messages.push("Bank transactions updated.");
  }
  if (!messages.length) return null;

  return (
    <View style={{ gap: BRAND.spacing.xs, paddingVertical: BRAND.spacing.xs }}>
      <Text accessibilityLiveRegion="polite" style={[TYPE.caption, { color: THEME.textSecondary }]}>
        {messages.join(" ")}
      </Text>
      {failed > 0 && (
        <TouchableOpacity accessibilityRole="button" onPress={() => router.navigate("/(tabs)/profile")}>
          <Text style={[TYPE.caption, { color: THEME.primary }]}>Manage bank connections</Text>
        </TouchableOpacity>
      )}
      {refreshFailed && (
        <TouchableOpacity accessibilityRole="button" onPress={() => { void onRefresh(); }}>
          <Text style={[TYPE.caption, { color: THEME.primary }]}>Refresh transactions</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
