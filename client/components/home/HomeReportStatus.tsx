import React from "react";
import { Text, View } from "react-native";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { useTheme } from "@/hooks/useRedux";
import type { useFinancialReport } from "@/hooks/reporting/useFinancialReport";
import DashboardState from "./DashboardState";

export default function HomeReportStatus({
  reporting,
  refreshing,
  screen = "Home",
}: {
  reporting: ReturnType<typeof useFinancialReport>;
  refreshing: boolean;
  screen?: "Home" | "Budgets";
}) {
  const { THEME } = useTheme();
  const { report, isLoading, isFetching, error, stale, refetch } = reporting;

  if (!report) {
    const pending = !error && (isLoading || isFetching);
    return (
      <View
        style={pending ? { minHeight: 335, gap: BRAND.spacing.sm } : undefined}
      >
        <DashboardState
          loading={pending}
          error={!pending}
          message={
            pending
              ? screen === "Budgets"
                ? "Loading your budgets…"
                : "Loading your monthly report…"
              : "Could not load this month’s report."
          }
          onRetry={refetch}
        />
        {pending && (
          <View aria-hidden style={{ gap: BRAND.spacing.sm }}>
            {[124, 104].map((height) => (
              <View
                key={height}
                style={{
                  height,
                  borderRadius: BRAND.radius.card,
                  backgroundColor: THEME.surface,
                }}
              />
            ))}
          </View>
        )}
      </View>
    );
  }

  if (error) {
    return (
      <DashboardState
        compact
        error
        message="Refresh failed. Showing your last available report."
        onRetry={refetch}
      />
    );
  }

  if (isFetching || refreshing) {
    return (
      <DashboardState
        compact
        loading
        message={
          isFetching ? "Updating your monthly report…" : `Refreshing ${screen}…`
        }
      />
    );
  }

  if (!stale) return null;
  const updated = new Date(report.generatedAt);
  const timestamp = Number.isNaN(updated.getTime())
    ? null
    : updated.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });

  return (
    <Text
      style={[
        TYPE.caption,
        { color: THEME.textSecondary, marginBottom: BRAND.spacing.sm },
      ]}
    >
      {timestamp
        ? `Report updated ${timestamp}`
        : "Showing your last available report"}
    </Text>
  );
}
