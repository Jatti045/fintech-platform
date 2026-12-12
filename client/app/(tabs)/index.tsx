import React, { useCallback, useState } from "react";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BRAND, TYPE } from "@/constants/ThemePalettes";
import { useHomeScreen } from "@/hooks/home/useHomeScreen";
import { useTheme } from "@/hooks/useRedux";
import UpcomingBillsCard from "@/components/home/UpcomingBillsCard";
import HomeHeader from "@/components/home/HomeHeader";
import MonthlyOverview from "@/components/home/MonthlyOverview";
import RecentTransactions from "@/components/home/RecentTransactions";
import BudgetOverview from "@/components/home/BudgetOverview";
import HomeReportStatus from "@/components/home/HomeReportStatus";
import HomeTransactionDetails from "@/components/home/HomeTransactionDetails";
import TransactionModal from "@/components/transaction/TxModal";
import type { ITransaction } from "@/types/transaction/types";

/** Home uses server-owned reporting values and keeps bills scoped to the current period. */
export default function Index() {
  const home = useHomeScreen();
  const { THEME } = useTheme();
  const [form, setForm] = useState<{
    open: boolean;
    transaction?: ITransaction;
  }>();
  const setFormOpen = useCallback((open: boolean) => {
    setForm((previous) => previous && { ...previous, open });
  }, []);
  const report = home.reporting.report;
  const empty =
    report?.transactionCount === 0 &&
    report.summary.monthlyIncome === 0 &&
    report.budgets.length === 0 &&
    !home.transactions.length &&
    !home.transactionsLoading &&
    !home.transactionsError;
  const showBills =
    home.isCurrentMonth &&
    (!empty ||
      home.upcomingBills.length > 0 ||
      home.hiddenBills.length > 0 ||
      home.latestBillChange ||
      home.billsLoading ||
      home.billsError);
  const bills = showBills && (
    <UpcomingBillsCard
      bills={home.upcomingBills}
      currencyCode={home.activeCurrency}
      onDismiss={home.handleDismissBill}
      loading={home.billsLoading}
      error={home.billsError}
      onRetry={home.retryBills}
      hiddenBillActions={{
        hiddenBills: home.hiddenBills,
        latestChange: home.latestBillChange,
        onRestore: home.handleRestoreBill,
      }}
    />
  );

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: THEME.background }}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: BRAND.gutter,
          paddingTop: BRAND.spacing.sm,
          paddingBottom: BRAND.spacing.xl,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={home.refreshing}
            onRefresh={home.onRefresh}
            progressBackgroundColor="transparent"
            colors={["transparent"]}
            tintColor="transparent"
          />
        }
      >
        <View
          style={{
            width: "100%",
            maxWidth: BRAND.pageWidth,
            alignSelf: "center",
          }}
        >
          <HomeHeader
            onSettingsPress={() => router.push("/(tabs)/profile")}
            month={home.month}
            year={home.year}
            onMonthChange={home.handleMonthChange}
          />
          <HomeReportStatus
            reporting={home.reporting}
            refreshing={home.refreshing}
          />
          {empty && (
            <View
              style={{
                backgroundColor: THEME.surface,
                padding: BRAND.spacing.md,
                borderRadius: BRAND.radius.card,
                marginBottom: BRAND.spacing.md,
              }}
            >
              <Text
                accessibilityRole="header"
                style={[TYPE.section, { color: THEME.textPrimary }]}
              >
                No activity in {home.monthLabel}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  if (home.isCurrentMonth) setForm({ open: true });
                  else home.handleMonthChange(home.currentPeriod);
                }}
                style={{
                  minHeight: BRAND.touchTarget,
                  justifyContent: "center",
                  alignSelf: "flex-start",
                }}
              >
                <Text style={[TYPE.label, { color: THEME.primary }]}>
                  {home.isCurrentMonth
                    ? "Add transaction"
                    : "Go to current month"}
                </Text>
              </TouchableOpacity>
            </View>
          )}
          {report && !empty && (
            <React.Fragment key={`${home.year}-${home.month}`}>
              <MonthlyOverview
                monthlyIncome={home.monthlyIncome}
                totalSpent={home.expenseTotal}
                monthLabel={home.monthLabel}
                currencyCode={report.currency}
                isCurrentMonth={home.isCurrentMonth}
                daily={report.daily}
                month={home.month}
                year={home.year}
                report={report}
              />
              <BudgetOverview
                report={report}
                onOpenBudgets={() => router.push("/(tabs)/budget")}
              />
            </React.Fragment>
          )}
          {home.nextBillSoon && bills}
          {!empty && (
            <RecentTransactions
              transactions={
                home.transactionsLoading ? [] : home.displayTransactions
              }
              currencyCode={home.activeCurrency}
              loading={home.transactionsLoading}
              error={home.transactionsError}
              onRetry={home.retryTransactions}
              onSeeAll={() => router.push("/(tabs)/transaction")}
              onOpenTransaction={(transaction) =>
                setForm({ open: true, transaction })
              }
            />
          )}
          {!home.nextBillSoon && bills}
        </View>
      </ScrollView>
      {form?.transaction ? (
        <HomeTransactionDetails
          transaction={form.transaction}
          currencyCode={home.activeCurrency}
          visible={form.open}
          onDismiss={() => setFormOpen(false)}
        />
      ) : (
        form && (
          <TransactionModal openSheet={form.open} setOpenSheet={setFormOpen} />
        )
      )}
    </SafeAreaView>
  );
}
