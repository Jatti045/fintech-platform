-- Read-only F1/F3 census. Run against a disposable or approved read replica.
-- Counts can overlap. No account identifiers or transaction details are returned.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '30s';

SELECT count(*) AS transactions,
       count(*) FILTER (WHERE b.id IS NOT NULL AND b.user_id <> t.user_id)
           AS cross_owner_budget,
       count(*) FILTER (
           WHERE b.id IS NOT NULL
             AND date_trunc('month', b.date AT TIME ZONE 'UTC') <>
                 date_trunc('month', t.transaction_date AT TIME ZONE 'UTC')
       ) AS cross_utc_month_budget,
       count(*) FILTER (WHERE t.budget_id IS NOT NULL AND t.type = 'INCOME')
           AS income_attached_to_budget,
       count(*) FILTER (WHERE nullif(btrim(t.base_currency), '') IS NULL)
           AS unknown_base_currency,
       count(*) FILTER (
           WHERE nullif(btrim(t.base_currency), '') IS NOT NULL
             AND upper(btrim(t.base_currency)) IS DISTINCT FROM upper(btrim(u.currency))
       ) AS base_currency_differs_from_account
FROM transactions AS t
JOIN users AS u ON u.id = t.user_id
LEFT JOIN budgets AS b ON b.id = t.budget_id;

COMMIT;
