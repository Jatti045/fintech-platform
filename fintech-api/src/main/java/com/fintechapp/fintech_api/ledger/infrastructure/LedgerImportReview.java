package com.fintechapp.fintech_api.ledger.infrastructure;

import com.fintechapp.fintech_api.dto.auth.AuthenticatedUser;
import com.fintechapp.fintech_api.dto.transaction.UpdateTransactionRequest;
import com.fintechapp.fintech_api.ledger.application.ApplyImportReview;
import com.fintechapp.fintech_api.service.TransactionService;
import org.springframework.transaction.annotation.Transactional;

/** Runs the review and existing transaction edits under the same database transaction. */
public class LedgerImportReview {
  private final ApplyImportReview apply;
  private final TransactionService writes;

  public LedgerImportReview(ApplyImportReview apply, TransactionService writes) {
    this.apply = apply;
    this.writes = writes;
  }

  @Transactional
  public void apply(AuthenticatedUser actor, ApplyImportReview.Review review) {
    apply.execute(
        actor == null ? null : actor.userId(),
        review,
        (id, budgetId, category) ->
            writes.updateTransaction(
                actor,
                id,
                new UpdateTransactionRequest(
                    null, null, category, null, null, null, budgetId, null, null, null)));
  }
}
