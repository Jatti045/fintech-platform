import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTheme } from "@/hooks/useRedux";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { formatCurrency } from "@/utils/helper";
import type { DisplayBudget, IBudget } from "@/types/budget/types";

export interface UnbudgetedBudgetSectionProps {
  budgets: DisplayBudget[];
  onSetLimit: (budget: IBudget) => void;
}

export default function UnbudgetedBudgetSection({
  budgets,
  onSetLimit,
}: UnbudgetedBudgetSectionProps) {
  const { THEME } = useTheme();
  if (!budgets.length) return null;
  return (
    <View style={styles.group}>
      <Text
        accessibilityRole="header"
        style={[TYPE.label, { color: THEME.textSecondary }]}
      >
        Categories without limits
      </Text>
      <View style={[styles.rows, { backgroundColor: THEME.surface }]}>
        {budgets.map((budget, index) => (
          <View
            key={budget.id}
            style={[
              styles.row,
              index > 0 && styles.divider,
              { borderColor: THEME.border },
            ]}
          >
            <View style={styles.summary}>
              <Text style={[TYPE.label, { color: THEME.textPrimary }]}>
                {budget.category}
              </Text>
              <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
                {formatCurrency(
                  Math.abs(budget.displaySpent),
                  budget.displayCurrency,
                )}{" "}
                {budget.displaySpent < 0 ? "net credits" : "net spending"}
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Set limit for ${budget.category}`}
              onPress={() => onSetLimit(budget)}
              style={styles.action}
            >
              <Text style={[TYPE.label, { color: THEME.primary }]}>
                Set limit
              </Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: BRAND.spacing.xs },
  rows: { borderRadius: BRAND.radius.input, overflow: "hidden" },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: BRAND.spacing.sm,
    paddingHorizontal: BRAND.spacing.md,
    paddingVertical: BRAND.spacing.xs,
  },
  summary: { flex: 1, flexBasis: 100, gap: BRAND.spacing.xs },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
  action: { minHeight: BRAND.touchTarget, justifyContent: "center" },
});
