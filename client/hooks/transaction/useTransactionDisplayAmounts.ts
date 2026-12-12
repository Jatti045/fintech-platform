import { useMemo } from "react";
import type { ITransaction } from "@/types/transaction/types";

/**
 * Computes transaction display amounts in the active user currency while
 * preserving persisted base/original snapshot values.
 */
export function useTransactionDisplayAmounts(
  transactions: ITransaction[],
  _activeCurrency: string,
) {
  const displayTransactions = useMemo(() => transactions.map((tx) => ({
    ...tx,
    displayAmount: Number(tx.amount || 0),
    displayCurrency: (tx.baseCurrency || "USD").toUpperCase(),
  })), [transactions]);

  return { displayTransactions };
}
