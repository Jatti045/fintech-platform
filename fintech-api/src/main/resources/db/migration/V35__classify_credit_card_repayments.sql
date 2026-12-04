ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS plaid_account_kind VARCHAR(255),
    ADD COLUMN IF NOT EXISTS credit_card_payment BOOLEAN;

-- Older imports retained the detailed Plaid category, but not its confidence,
-- institutional transaction code, or account type. Repair explicit repayments
-- only. Signed expense credits retain their established refund classification.
CREATE TEMP TABLE plaid_card_payment_repairs ON COMMIT DROP AS
SELECT id, budget_id FROM transactions
WHERE credit_card_payment IS NULL
  AND plaid_transaction_id IS NOT NULL AND amount > 0
  AND UPPER(TRIM(plaid_pfc_detailed)) = 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT';

UPDATE transactions t
SET credit_card_payment = TRUE, is_transfer = TRUE, budget_id = NULL
FROM plaid_card_payment_repairs r WHERE t.id = r.id;

UPDATE budgets b SET spent = (
    SELECT COALESCE(SUM(t.amount), 0) FROM transactions t
    WHERE t.budget_id = b.id AND t.type = 'EXPENSE' AND t.is_transfer = FALSE)
WHERE b.id IN (SELECT budget_id FROM plaid_card_payment_repairs);

UPDATE transactions SET credit_card_payment = FALSE WHERE credit_card_payment IS NULL;
ALTER TABLE transactions
    ALTER COLUMN credit_card_payment SET DEFAULT FALSE,
    ALTER COLUMN credit_card_payment SET NOT NULL;

DROP TABLE plaid_card_payment_repairs;
