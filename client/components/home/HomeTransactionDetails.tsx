import React from "react";
import { StyleSheet, Text, View } from "react-native";
import FundleafSheet from "@/components/sheets/FundleafSheet";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { useTheme } from "@/hooks/useRedux";
import { formatCurrency } from "@/utils/helper";
import { safeAmount } from "@/utils/transaction/helpers";
import { TransactionType, type ITransaction } from "@/types/transaction/types";

export default function HomeTransactionDetails({
  transaction,
  currencyCode,
  visible,
  onDismiss,
}: {
  transaction: ITransaction;
  currencyCode: string;
  visible: boolean;
  onDismiss: () => void;
}) {
  const { THEME } = useTheme();
  const amount = safeAmount(transaction.displayAmount ?? transaction.amount);
  const currency =
    transaction.displayCurrency || transaction.baseCurrency || currencyCode;
  const expense = transaction.type === TransactionType.EXPENSE;
  const sign = expense && amount >= 0 ? "−" : "+";
  const kind = transaction.isCreditCardPayment
    ? "Credit card payment"
    : transaction.isTransfer
    ? "Transfer"
    : expense
      ? amount < 0
        ? "Credit"
        : "Expense"
      : "Income";
  const date = new Date(transaction.date);
  const metadata = [
    { label: "Type", value: kind },
    { label: "Category", value: transaction.category || "Uncategorized" },
    {
      label: "Date",
      value: Number.isNaN(date.getTime())
        ? "Unavailable"
        : date.toLocaleDateString(undefined, {
            month: "long",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          }),
    },
  ];
  const originalCurrency = transaction.originalCurrency;
  if (
    originalCurrency &&
    originalCurrency !== currency &&
    transaction.originalAmount != null
  ) {
    metadata.push({
      label: "Original amount",
      value: formatCurrency(
        Math.abs(transaction.originalAmount),
        originalCurrency,
      ),
    });
  }

  return (
    <FundleafSheet
      visible={visible}
      onDismiss={onDismiss}
      title="Transaction details"
    >
      <View style={styles.content}>
        <Text style={[TYPE.label, { color: THEME.textSecondary }]}>
          {transaction.name || "Transaction"}
        </Text>
        <Text style={[TYPE.total, { color: THEME.textPrimary }]}>
          {sign}
          {formatCurrency(Math.abs(amount), currency)}
        </Text>
        {metadata.map(({ label, value }) => (
          <View key={label} style={[styles.row, { borderColor: THEME.border }]}>
            <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
              {label}
            </Text>
            <Text
              style={[TYPE.label, { color: THEME.textPrimary, flexShrink: 1 }]}
            >
              {value}
            </Text>
          </View>
        ))}
        {transaction.isCreditCardPayment && (
          <Text style={[TYPE.caption, { color: THEME.textSecondary }]}>
            Spending includes recorded purchases. Purchases on an unconnected card may be missing.
          </Text>
        )}
      </View>
    </FundleafSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: BRAND.spacing.sm, paddingBottom: BRAND.spacing.sm },
  row: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: BRAND.spacing.sm,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: BRAND.spacing.xs,
  },
});
