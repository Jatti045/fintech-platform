-- Fail atomically rather than assigning any historical spending to another owner.
SET LOCAL lock_timeout = '5s';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM transactions t JOIN budgets b ON t.budget_id=b.id
             WHERE t.user_id IS DISTINCT FROM b.user_id) THEN
    RAISE EXCEPTION 'Budget owner census failed. Reconcile mismatches before migration.';
  END IF;
END $$;
ALTER TABLE budgets ADD CONSTRAINT uq_budget_owner_id UNIQUE (user_id, id);
ALTER TABLE transactions ADD CONSTRAINT fk_transaction_budget_owner
    FOREIGN KEY (user_id, budget_id) REFERENCES budgets(user_id, id) MATCH SIMPLE;
