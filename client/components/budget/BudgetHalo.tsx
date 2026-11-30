import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/hooks/useRedux";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import ProgressTrack from "@/components/global/ProgressTrack";
import DashboardCard from "@/components/home/DashboardCard";
import { formatCurrency } from "@/utils/helper";
import { summarizeBudgetLimits } from "@/utils/budget/summarizeBudgetLimits";
import type { IFinancialReport } from "@/types/financialSummary/types";
import BrandButton from "@/components/brand/BrandButton";

export default function BudgetHalo({
  report,
  onSetup,
}: {
  report: IFinancialReport;
  onSetup: () => void;
}) {
  const { THEME } = useTheme();
  const netSpent = report.summary.netSpent;
  const { remaining, totalLimit, spendingWithinLimits, outside, percent } =
    summarizeBudgetLimits(report.budgets, netSpent);
  const hasLimits = percent != null;
  const color =
    hasLimits && remaining < 0
      ? THEME.danger
      : percent != null && percent >= 80
        ? THEME.warning
        : THEME.primary;
  const money = (value: number) =>
    formatCurrency(Math.abs(value), report.currency);
  const headline = hasLimits
    ? remaining < 0
      ? "Over set limits"
      : "Left across set limits"
    : netSpent < 0
      ? "Monthly net credits"
      : "Monthly net spending";
  const amount = money(hasLimits ? remaining : netSpent);

  return (
    <DashboardCard
      padding={BRAND.spacing.md}
      style={[styles.summary, { borderColor: THEME.border }]}
    >
      <Text
        accessibilityRole="header"
        style={[TYPE.label, { color: THEME.textSecondary }]}
      >
        {headline}
      </Text>
      <Text
        style={[
          TYPE.total,
          amount.length > 14 && styles.longAmount,
          {
            color:
              hasLimits && remaining < 0 ? THEME.danger : THEME.textPrimary,
          },
        ]}
      >
        {amount}
      </Text>
      {hasLimits ? (
        <>
          <ProgressTrack
            percent={percent}
            label="Overall budget progress"
            description={`${formatCurrency(spendingWithinLimits, report.currency)} net spending of ${money(totalLimit)} across set limits`}
            color={color}
          />
          <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
            {money(spendingWithinLimits)}{" "}
            {spendingWithinLimits < 0 ? "net credits against" : "of"}{" "}
            {money(totalLimit)}
            {spendingWithinLimits >= 0 ? " used" : ""}
          </Text>
          {outside !== 0 && (
            <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
              {money(outside)} {outside < 0 ? "net credits" : "net spending"}{" "}
              outside set limits
            </Text>
          )}
        </>
      ) : (
        <View style={styles.setup}>
          <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
            No budget limits set for this month.
          </Text>
          <BrandButton label="Set up my month" onPress={onSetup} />
        </View>
      )}
    </DashboardCard>
  );
}

const styles = StyleSheet.create({
  summary: {
    gap: BRAND.spacing.sm,
    marginBottom: BRAND.spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  longAmount: { fontSize: 32 },
  setup: { gap: BRAND.spacing.sm },
});
