package com.fintechapp.fintech_api.dto.transaction;

import com.fintechapp.fintech_api.model.TransactionType;
import java.time.Instant;
import java.util.List;

public record TransactionsResponse(boolean success, String message, Data data) {

  public record Data(List<TransactionItem> transaction, Pagination pagination, Filters filters) {}

  public record TransactionItem(
      String id,
      String name,
      Instant date,
      String category,
      TransactionType type,
      boolean isTransfer,
      double amount,
      String baseCurrency,
      Double originalAmount,
      String originalCurrency,
      String description,
      BudgetInfo budget,
      String budgetId,
      Classification classification,
      boolean isCreditCardPayment) {
    public TransactionItem(
        String id,
        String name,
        Instant date,
        String category,
        TransactionType type,
        boolean isTransfer,
        double amount,
        String baseCurrency,
        Double originalAmount,
        String originalCurrency,
        String description,
        BudgetInfo budget,
        String budgetId) {
      this(
          id,
          name,
          date,
          category,
          type,
          isTransfer,
          amount,
          baseCurrency,
          originalAmount,
          originalCurrency,
          description,
          budget,
          budgetId,
          null,
          false);
    }
  }

  public record Classification(
      String providerName,
      String providerCategory,
      String nameSource,
      String categorySource,
      String budgetSource,
      String ruleId,
      Long ruleVersion,
      String ruleTitle,
      boolean legacyPreserved,
      boolean rulesDisabled,
      String accountId) {}

  public record BudgetInfo(String id, String category, double limit, double spent) {}

  public record Pagination(
      int currentPage,
      int totalPages,
      long totalCount,
      boolean hasNextPage,
      boolean hasPrevPage,
      int limit) {}

  public record Filters(
      String type,
      String category,
      String startDate,
      String endDate,
      String budgetId,
      Double minAmount,
      Double maxAmount) {
    public Filters(
        String type, String category, String startDate, String endDate, String budgetId) {
      this(type, category, startDate, endDate, budgetId, null, null);
    }
  }
}
