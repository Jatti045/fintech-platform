import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { useTheme } from "@/hooks/useRedux";
import { hexToRgba, formatCurrency } from "@/utils/helper";
import CashFlowRibbons, { type CashFlowBranch } from "./CashFlowRibbons";

export default function CashFlowPanel({
  income,
  spent,
  expected,
  currency,
}: {
  income: number;
  spent: number;
  expected: boolean;
  currency: string;
}) {
  const { THEME, selectedAccent } = useTheme();
  const spentColor = selectedAccent === "Fern" ? THEME.chart4 : THEME.primary;
  const [selection, setSelection] = useState<{
    branch: CashFlowBranch;
    trace: number;
  }>({
    branch: "left",
    trace: 0,
  });
  const share = spent / income;
  // A split is meaningful only when both destinations have a positive share.
  const hasSplit = share > 0 && share < 1;
  const selectedBranch = selection.branch;
  const figures = [
    {
      branch: "left",
      label: expected ? "Expected income" : "Recorded income",
      value: income,
      color: THEME.success,
    },
    {
      branch: "spent",
      label: spent < 0 ? "Net credits" : "Net spending",
      value: Math.abs(spent),
      color: spentColor,
    },
  ] as const;

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: THEME.surface, borderColor: THEME.border },
      ]}
    >
      {hasSplit && (
        <CashFlowRibbons
          spentColor={spentColor}
          spentShare={share}
          selected={selectedBranch}
          trace={selection.trace}
        />
      )}
      <View style={styles.figures}>
        {figures.map(({ branch, label, value, color }) => {
          const selected = hasSplit && selectedBranch === branch;
          const amount = formatCurrency(value, currency);
          const content = (
            <>
              <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
                {label}
              </Text>
              <Text style={[TYPE.amount, { color: THEME.textPrimary }]}>
                {amount}
              </Text>
            </>
          );
          const amountLayout =
            amount.length > 14 ? styles.fullWidth : undefined;
          if (!hasSplit)
            return (
              <View key={branch} style={[styles.figure, amountLayout]}>
                {content}
              </View>
            );
          return (
            <TouchableOpacity
              key={branch}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${amount}`}
              accessibilityHint={
                branch === "left"
                  ? "Highlights the income left ribbon"
                  : "Highlights the spending ribbon"
              }
              accessibilityState={{ selected }}
              onPress={() =>
                setSelection((previous) => ({
                  branch,
                  trace: previous.trace + 1,
                }))
              }
              activeOpacity={0.75}
              style={[
                styles.figure,
                amountLayout,
                {
                  backgroundColor: selected
                    ? hexToRgba(color, 0.13)
                    : THEME.surfaceHover,
                },
              ]}
            >
              {content}
            </TouchableOpacity>
          );
        })}
      </View>
      {hasSplit && (
        <Text
          accessibilityLiveRegion="polite"
          style={[TYPE.caption, { color: THEME.textSecondary }]}
        >
          {selectedBranch === "spent"
            ? `${Math.round(share * 100)}% of ${expected ? "expected" : "recorded"} income spent`
            : `${100 - Math.round(share * 100)}% of ${expected ? "expected" : "recorded"} income left`}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: BRAND.radius.card,
    padding: BRAND.spacing.sm + BRAND.spacing.xs,
    gap: BRAND.spacing.sm,
  },
  figures: { flexDirection: "row", flexWrap: "wrap", gap: BRAND.spacing.sm },
  figure: {
    flexBasis: 108,
    flexGrow: 1,
    minHeight: BRAND.touchTarget,
    borderRadius: BRAND.radius.input,
    padding: BRAND.spacing.sm,
    gap: 2,
    justifyContent: "center",
  },
  fullWidth: { flexBasis: "100%" },
});
