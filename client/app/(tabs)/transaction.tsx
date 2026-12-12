import FundleafLoader from "@/components/brand/FundleafLoader";
import LedgerTools from "@/components/transaction/LedgerTools";
import { sessionGeneration } from "@/utils/session";
import React from "react";
import { RefreshControl, SectionList, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BRAND } from "@/constants/ThemePalettes";
import { useTheme } from "@/hooks/useRedux";
import { useTransactionScreen } from "@/hooks/transaction/useTransactionScreen";
import TransactionHeader from "@/components/transaction/TransactionHeader";
import TransactionModal from "@/components/transaction/TxModal";
import AddNewTransactionButton from "@/components/transaction/AddTxButton";
import Loader from "@/utils/loader";
import BankImportProgress from "@/components/transaction/BankImportProgress";
import LastSynced from "@/components/plaid/LastSynced";
import type {
  GroupedSection,
  TransactionItem,
} from "@/types/transaction/types";

/**
 * TransactionScreen is a composition/orchestration layer only:
 *
 *  - `useTransactionScreen` owns all screen orchestration (selectors, search,
 *    filters, load-more, refresh, modal state, loader state, render callbacks)
 *  - `TransactionHeader` is the fixed top content (title + FlowHeader +
 *    search + filters)
 *  - `TransactionModal` / `AddNewTransactionButton` / `Loader` are the
 *    self-contained chrome
 */
export default function TransactionScreen() {
  const { THEME } = useTheme();

  const {
    spending, budgets,
    displayTransactions,
    categories,
    categoriesLoading,
    categoriesError,
    requestCategories,
    retryCategories,
    monthlyIncome,
    actualIncome,
    expectedIncome,
    activeCurrency,
    month,
    year,
    searchQuery,
    handleSearchQueryChange,
    isSearching,
    filterCategoryId,
    setFilterCategoryId,
    minAmount,
    setMinAmount,
    maxAmount,
    setMaxAmount,
    clearFilters,
    amountFilterError,
    sectionsWithTotals,
    keyExtractor,
    renderSectionHeader,
    renderItem,
    listFooter,
    listEmpty,
    ledgerReady,
    ledgerError,
    refreshing,
    onRefresh,
    openSheet,
    setOpenSheet,
    editingTransaction,
    handleModalClose,
    isLoaderVisible,
    loaderMessage,
  } = useTransactionScreen();

  const [tool, setTool] = React.useState<"review" | "export" | null>(null);
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ backgroundColor: THEME.background, flex: 1 }}
    >
      <SectionList<TransactionItem, GroupedSection>
        sections={sectionsWithTotals}
        keyExtractor={keyExtractor}
        renderSectionHeader={renderSectionHeader}
        renderItem={renderItem}
        contentContainerStyle={{
          paddingBottom: BRAND.spacing.xl,
          paddingTop: BRAND.spacing.sm,
          paddingHorizontal: BRAND.gutter,
          width: "100%",
          maxWidth: BRAND.pageWidth,
          alignSelf: "center",
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        refreshControl={
          <RefreshControl
            refreshing={isSearching ? false : refreshing}
            onRefresh={onRefresh}
            progressBackgroundColor="transparent"
            colors={["transparent"]}
            tintColor="transparent"
          />
        }
        ListHeaderComponent={
          <View>
            {!isSearching && refreshing && (
              <FundleafLoader
                color={THEME.primary}
                accessibilityLabel="Refreshing"
              />
            )}
            <TransactionHeader
              displayTransactions={displayTransactions}
              month={month}
              year={year}
              monthlyIncome={monthlyIncome}
              actualIncome={actualIncome}
              expectedIncome={expectedIncome}
              currencyCode={activeCurrency}
              searchQuery={searchQuery}
              onSearchChange={handleSearchQueryChange}
              categories={categories}
              categoriesLoading={categoriesLoading}
              categoriesError={categoriesError}
              requestCategories={requestCategories}
              retryCategories={retryCategories}
              filterCategoryId={filterCategoryId}
              onFilterCategoryChange={setFilterCategoryId}
              minAmount={minAmount}
              onMinAmountChange={setMinAmount}
              maxAmount={maxAmount}
              onMaxAmountChange={setMaxAmount}
              onClearFilters={clearFilters}
              amountFilterError={amountFilterError}
              createAction={
                <AddNewTransactionButton setOpenSheet={setOpenSheet} compact />
              }
            />
            <View style={{flexDirection: "row", flexWrap: "wrap", gap: 18}}>
              {(["review","export"] as const).map(mode => (
                <TouchableOpacity key={mode} accessibilityRole="button" onPress={() => setTool(mode)}
                  style={{minHeight: BRAND.touchTarget, justifyContent: "center"}}>
                  <Text style={{color: THEME.primary}}>{mode === "review" ? "Review imports" : "Export CSV"}</Text>
                </TouchableOpacity>
              ))}
              {spending && <TouchableOpacity accessibilityRole="button" onPress={clearFilters}
                style={{minHeight: BRAND.touchTarget, justifyContent: "center"}}>
                <Text style={{color: THEME.primary}}>{spending.label} spending · Clear</Text>
              </TouchableOpacity>}
            </View>
            <BankImportProgress ledgerReady={ledgerReady} ledgerError={ledgerError} onRefresh={onRefresh} />
            <LastSynced />
          </View>
        }
      />

      {/* Create / Edit modal — self-contained via useTransactionOperations */}
      {tool && <LedgerTools key={`${sessionGeneration()}-${year}-${month}`} mode={tool}
        budgets={budgets} month={month} year={year} close={() => setTool(null)} />}
      <TransactionModal
        openSheet={openSheet}
        setOpenSheet={setOpenSheet}
        editingTransaction={editingTransaction}
        onClose={handleModalClose}
      />

      {/* Full-screen loader overlay */}
      {isLoaderVisible ? <Loader msg={loaderMessage} /> : null}
    </SafeAreaView>
  );
}
