package com.fintechapp.fintech_api.ledger.application;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Validates and applies a selected batch inside the caller's transaction. */
public final class ApplyImportReview {
  public interface Store {
    boolean lockOwner(String ownerId);

    boolean lockDestination(String ownerId, LocalDate month, String budgetId, String category);

    List<Selection> eligibleSelections(String ownerId, LocalDate month);
  }

  @FunctionalInterface
  public interface Editor {
    void assign(String transactionId, String budgetId, String category);
  }

  public record Selection(String id, String revision) {}

  public record Review(LocalDate month, String budgetId, String category, List<Selection> rows) {}

  public static final class OwnerUnavailable extends RuntimeException {}

  public static final class InvalidSelection extends RuntimeException {}

  public static final class StaleSelection extends RuntimeException {}

  private final Store store;

  public ApplyImportReview(Store store) {
    this.store = store;
  }

  public void execute(String ownerId, Review review, Editor editor) {
    if (ownerId == null || ownerId.isBlank()) {
      throw new OwnerUnavailable();
    }
    validate(review);
    if (!store.lockOwner(ownerId)) {
      throw new OwnerUnavailable();
    }
    if (!store.lockDestination(ownerId, review.month(), review.budgetId(), review.category())) {
      throw new StaleSelection();
    }

    Set<Selection> eligible = new HashSet<>(store.eligibleSelections(ownerId, review.month()));
    Set<String> ids = new HashSet<>();
    for (Selection row : review.rows()) {
      if (row == null || !ids.add(row.id())) {
        throw new InvalidSelection();
      }
      if (!eligible.contains(row)) {
        throw new StaleSelection();
      }
    }
    for (Selection row : review.rows()) {
      editor.assign(row.id(), review.budgetId(), review.category());
    }
  }

  private static void validate(Review review) {
    if (review == null
        || review.month() == null
        || review.month().getDayOfMonth() != 1
        || review.month().getYear() < 1
        || review.month().isAfter(LocalDate.of(9999, 11, 1))
        || review.budgetId() == null
        || review.category() == null
        || review.category().isBlank()
        || review.rows() == null
        || review.rows().isEmpty()
        || review.rows().size() > 25) {
      throw new InvalidSelection();
    }
  }
}
