import React, { useState } from "react";
import { Text, TouchableOpacity, View, StyleSheet } from "react-native";
import DisclosureChevron from "@/components/global/DisclosureChevron";
import ProgressTrack from "@/components/global/ProgressTrack";
import { useTheme } from "@/hooks/useRedux";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { formatCurrency } from "@/utils/helper";
import type { IFinancialReport } from "@/types/financialSummary/types";
import BudgetCategoryDetails from "./BudgetCategoryDetails";
import {
  compareBudgetUrgency,
  summarizeBudgetLimits,
} from "@/utils/budget/summarizeBudgetLimits";

export default function BudgetOverview({
  report,
  onOpenBudgets,
}: {
  report: IFinancialReport;
  onOpenBudgets: () => void;
}) {
  const { THEME } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const limited = report.budgets.filter(
    ({ limit }) => Math.round(limit * 100) > 0,
  );
  const ordered = limited.sort(compareBudgetUrgency);
  const { remaining, totalLimit, spendingWithinLimits, outside, percent } =
    summarizeBudgetLimits(report.budgets, report.summary.netSpent);
  const over = limited.filter(({ remaining }) => remaining < 0);
  const format = (amount: number) => formatCurrency(amount, report.currency);
  const limitColor = remaining < 0 ? THEME.danger : THEME.primary;

  return (
    <View style={[styles.card, { backgroundColor: THEME.surface }]}>
      <View style={styles.header}>
        <View style={styles.summary}>
          <Text
            accessibilityRole="header"
            style={[TYPE.section, { color: THEME.textPrimary }]}
          >
            Monthly budget
          </Text>
          {limited.length > 0 && (
            <Text style={[TYPE.label, { color: limitColor }]}>
              {format(Math.abs(remaining))}{" "}
              {remaining < 0 ? "over" : "left across"} set limits
            </Text>
          )}
        </View>
        {limited.length > 0 && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Budget category details"
            accessibilityState={{ expanded }}
            aria-expanded={expanded}
            onPress={() => setExpanded((visible) => !visible)}
            style={[styles.control, { backgroundColor: THEME.subtleSurface }]}
          >
            <DisclosureChevron expanded={expanded} color={THEME.primary} />
          </TouchableOpacity>
        )}
      </View>
      {limited.length > 0 && (
        <ProgressTrack
          percent={percent ?? 0}
          description={`${format(spendingWithinLimits)} net spending of ${format(totalLimit)} across set limits`}
          color={limitColor}
        />
      )}
      {over.length === 1 && (
        <Text style={[TYPE.caption, { color: THEME.danger }]}>
          {over[0].category} · {format(-over[0].remaining)} over
        </Text>
      )}
      {over.length > 1 && (
        <Text style={[TYPE.caption, { color: THEME.danger }]}>
          {over.length} categories over budget · {over[0].category}{" "}
          {format(-over[0].remaining)} over
        </Text>
      )}
      {outside !== 0 && (
        <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
          {format(Math.abs(outside))}{" "}
          {outside < 0 ? "net credits" : "net spending"} outside set limits
        </Text>
      )}
      {limited.length === 0 ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Set budget limits"
          onPress={onOpenBudgets}
          style={styles.link}
        >
          <Text style={[TYPE.label, { color: THEME.primary }]}>
            Set budget limits
          </Text>
        </TouchableOpacity>
      ) : (
        expanded && (
          <>
            <BudgetCategoryDetails
              budgets={ordered}
              currency={report.currency}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="View budgets"
              onPress={onOpenBudgets}
              style={styles.link}
            >
              <Text style={[TYPE.label, { color: THEME.primary }]}>
                View budgets
              </Text>
            </TouchableOpacity>
          </>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: BRAND.spacing.md,
    gap: BRAND.spacing.sm,
    padding: BRAND.spacing.md,
    borderRadius: BRAND.radius.card,
  },
  header: { flexDirection: "row", alignItems: "center", gap: BRAND.spacing.sm },
  summary: { flex: 1, gap: BRAND.spacing.xs },
  control: {
    width: BRAND.touchTarget,
    minHeight: BRAND.touchTarget,
    borderRadius: BRAND.radius.button,
    alignItems: "center",
    justifyContent: "center",
  },
  link: {
    alignSelf: "flex-start",
    minHeight: BRAND.touchTarget,
    justifyContent: "center",
  },
});
