import DisclosureChevron from "@/components/global/DisclosureChevron";
import React, { useState } from "react";
import { TouchableOpacity, StyleSheet, Text, View } from "react-native";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { formatCurrency } from "@/utils/helper";
import { useTheme } from "@/hooks/useRedux";
import type { IFinancialReport } from "@/types/financialSummary/types";
import CashFlowPanel from "./CashFlowPanel";
import MonthlyDetails from "./MonthlyDetails";

export interface MonthlyOverviewProps {
  monthlyIncome: number;
  totalSpent: number;
  monthLabel: string;
  currencyCode: string;
  isCurrentMonth: boolean;
  daily?: { day: number; netSpent: number }[];
  month?: number;
  year?: number;
  report?: IFinancialReport;
}

export default function MonthlyOverview(props: MonthlyOverviewProps) {
  const { monthlyIncome, totalSpent, currencyCode, report } = props;
  const [expanded, setExpanded] = useState(false);
  const { THEME } = useTheme();
  const income = Math.max(0, monthlyIncome || 0);
  const remaining = report?.summary.netRemaining ?? income - totalSpent;
  const expected = report?.incomeBasis === "EXPECTED";
  const over = income > 0 && remaining < 0;
  const headline =
    income <= 0
      ? totalSpent < 0
        ? "Net credits this month"
        : "Net spending this month"
      : over
        ? expected
          ? "Over expected income"
          : "Over recorded income"
        : expected
          ? "Left against expected income"
          : "Left after spending";
  const amount = formatCurrency(
    Math.abs(income > 0 ? remaining : totalSpent),
    currencyCode,
  );
  const daily = props.daily ?? report?.daily;
  const hasDetails =
    daily?.some(({ netSpent }) => netSpent !== 0) ||
    report?.categories.some(({ netSpent }) => netSpent !== 0) ||
    (!props.isCurrentMonth &&
      report?.previousPeriod?.spendingChangePercentage != null);

  return (
    <View style={styles.section}>
      <View style={styles.headline}>
        <View style={styles.heading}>
          <Text
            accessibilityRole="header"
            style={[TYPE.label, { color: THEME.textSecondary, flexShrink: 1 }]}
          >
            {headline}
          </Text>
          <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
            {currencyCode}
          </Text>
        </View>
        <Text
          style={[
            TYPE.total,
            amount.length > 14 && styles.longAmount,
            { color: over ? THEME.danger : THEME.textPrimary },
          ]}
        >
          {amount}
        </Text>
        {income <= 0 && (
          <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
            No income recorded or planned for this month.
          </Text>
        )}
      </View>
      {income > 0 && (
        <CashFlowPanel
          income={income}
          spent={totalSpent}
          expected={expected}
          currency={currencyCode}
        />
      )}
      {Boolean(hasDetails) && (
        <View style={[styles.details, { borderColor: THEME.border }]}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Monthly details"
            accessibilityState={{ expanded }}
            onPress={() => setExpanded((open) => !open)}
            activeOpacity={0.75}
            style={styles.disclosure}
          >
            <Text
              style={[TYPE.label, { color: THEME.textPrimary, flexShrink: 1 }]}
            >
              Monthly details
            </Text>
            <DisclosureChevron expanded={expanded} color={THEME.primary} />
          </TouchableOpacity>
          {expanded && <MonthlyDetails {...props} daily={daily} />}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: BRAND.spacing.md, gap: BRAND.spacing.xs },
  headline: {
    paddingHorizontal: BRAND.spacing.xs,
    paddingBottom: BRAND.spacing.xs,
    gap: BRAND.spacing.xs,
  },
  longAmount: { fontSize: 32 },
  heading: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: BRAND.spacing.sm,
  },
  details: { borderBottomWidth: StyleSheet.hairlineWidth },
  disclosure: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: BRAND.touchTarget,
    paddingHorizontal: BRAND.spacing.xs,
    gap: BRAND.spacing.sm,
  },
});
