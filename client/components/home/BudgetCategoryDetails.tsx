import React from "react";
import { StyleSheet, View, Text } from "react-native";
import { useTheme } from "@/hooks/useRedux";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { formatCurrency } from "@/utils/helper";
import type { IFinancialReport } from "@/types/financialSummary/types";

export default function BudgetCategoryDetails({
  budgets,
  currency,
}: {
  budgets: IFinancialReport["budgets"];
  currency: string;
}) {
  const { THEME } = useTheme();
  return (
    <View>
      {budgets.slice(0, 3).map(({ id, category, remaining }) => (
        <View key={id} style={[styles.row, { borderColor: THEME.border }]}>
          <Text
            style={[TYPE.body, { color: THEME.textPrimary, flexShrink: 1 }]}
          >
            {category}
          </Text>
          <Text
            style={[
              TYPE.caption,
              { color: remaining < 0 ? THEME.danger : THEME.textSecondary },
            ]}
          >
            {formatCurrency(Math.abs(remaining), currency)}{" "}
            {remaining < 0 ? "over budget" : "left"}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: BRAND.spacing.sm,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: BRAND.spacing.xs,
  },
});
