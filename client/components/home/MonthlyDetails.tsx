import { openSpending } from "@/utils/transaction/openSpending";
import React from "react";
import { StyleSheet, Text, View, TouchableOpacity } from "react-native";
import { useTheme } from "@/hooks/useRedux";
import { formatCurrency } from "@/utils/helper";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import type { MonthlyOverviewProps } from "./MonthlyOverview";

const HALF_CHART_HEIGHT = 44;

export default function MonthlyDetails({
  currencyCode,
  daily = [],
  month,
  year,
  isCurrentMonth,
  report,
}: MonthlyOverviewProps) {
  const { THEME } = useTheme();
  const now = new Date();
  const targetMonth = month ?? now.getUTCMonth();
  const targetYear = year ?? now.getUTCFullYear();
  const lastDay = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  const endDay = isCurrentMonth ? Math.min(now.getUTCDate(), lastDay) : lastDay;
  const startDay = 1;
  const bars = Array.from({ length: endDay - startDay + 1 }, (_, index) => {
    const day = startDay + index;
    return {
      day,
      value: daily.find((point) => point.day === day)?.netSpent ?? 0,
    };
  });
  const maximum = Math.max(1, ...bars.map(({ value }) => Math.abs(value)));
  const dateLabel = (day: number) =>
    new Date(Date.UTC(targetYear, targetMonth, day)).toLocaleDateString(
      undefined,
      {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      },
    );
  const categories = [...(report?.categories ?? [])]
    .filter(({ netSpent }) => netSpent !== 0)
    .sort((a, b) => Math.abs(b.netSpent) - Math.abs(a.netSpent))
    .slice(0, 3);
  const previous = report?.previousPeriod;
  // The report carries a full prior month. Use it only for completed periods.
  const change =
    !isCurrentMonth && previous?.spendingChangePercentage != null
      ? previous.netSpentChange
      : null;

  return (
    <View style={styles.content}>
      {bars.some(({ value }) => value !== 0) && (
        <View style={styles.group}>
          <Text style={[TYPE.label, { color: THEME.textPrimary }]}>
            Daily net spending
          </Text>
          <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
            Spending above the line · Credits below
          </Text>
          <View style={styles.chart}>
            <View
              aria-hidden
              style={[styles.baseline, { backgroundColor: THEME.border }]}
            />
            {bars.map(({ day, value }) => {
              const height =
                value === 0
                  ? 0
                  : Math.max(
                      2,
                      Math.round(
                        (Math.abs(value) / maximum) * HALF_CHART_HEIGHT,
                      ),
                    );
              const credit = value < 0;
              return (
                <View
                  key={day}
                  accessible
                  accessibilityLabel={`${dateLabel(day)}, ${formatCurrency(Math.abs(value), currencyCode)} ${credit ? "net credits" : "net spending"}`}
                  style={styles.chartColumn}
                >
                  <View
                    aria-hidden
                    testID={`daily-bar-${day}`}
                    style={[
                      styles.bar,
                      {
                        height,
                        top: credit
                          ? HALF_CHART_HEIGHT
                          : HALF_CHART_HEIGHT - height,
                        backgroundColor: credit ? THEME.success : THEME.primary,
                      },
                    ]}
                  />
                </View>
              );
            })}
          </View>
          <View style={styles.inline}>
            <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
              {dateLabel(startDay)}
            </Text>
            {endDay !== startDay && (
              <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
                {dateLabel(endDay)}
              </Text>
            )}
          </View>
        </View>
      )}
      {categories.length > 0 && (
        <View style={styles.group}>
          <Text style={[TYPE.label, { color: THEME.textPrimary }]}>
            Category breakdown
          </Text>
          {categories.map(({ category, netSpent }) => (
            <TouchableOpacity key={category} style={styles.inline} accessibilityRole="button"
              accessibilityLabel={`View ${category} spending`}
              onPress={() => openSpending(targetMonth, targetYear, category)}>
              <Text
                style={[
                  TYPE.body,
                  { color: THEME.textSecondary, flexShrink: 1 },
                ]}
              >
                {category}
              </Text>
              <Text
                style={[
                  TYPE.amount,
                  { color: netSpent < 0 ? THEME.success : THEME.textPrimary },
                ]}
              >
                {formatCurrency(Math.abs(netSpent), currencyCode)}
                {netSpent < 0 ? " credit" : ""}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      {change != null && (
        <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
          {change === 0
            ? "Net spending matched the previous month"
            : `${formatCurrency(Math.abs(change), currencyCode)} ${change > 0 ? "more" : "less"} net spending than the previous month`}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: BRAND.spacing.xs,
    paddingBottom: BRAND.spacing.md,
    gap: BRAND.spacing.md,
  },
  group: { gap: BRAND.spacing.xs },
  chart: { flexDirection: "row", height: HALF_CHART_HEIGHT * 2 },
  baseline: {
    position: "absolute",
    left: 0,
    right: 0,
    top: HALF_CHART_HEIGHT,
    height: 1,
  },
  chartColumn: { flex: 1, alignItems: "center" },
  bar: { position: "absolute", width: "60%", maxWidth: 8, borderRadius: 3 },
  inline: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: BRAND.spacing.sm,
  },
});
