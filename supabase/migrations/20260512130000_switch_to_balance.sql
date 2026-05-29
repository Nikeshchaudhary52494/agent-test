-- ============================================================
-- Transition from Credits to Balance
-- ============================================================

-- Drop dependent views before any renames or alterations
DROP VIEW IF EXISTS account_credit_summary CASCADE;
DROP VIEW IF EXISTS account_balance_summary CASCADE;

-- Drop dependent triggers before altering column types
DROP TRIGGER IF EXISTS trg_lead_activities_credits_deduct ON lead_activities;
DROP TRIGGER IF EXISTS trg_credit_purchases_after_insert ON credit_purchases;

-- 1. Rename columns in accounts
ALTER TABLE accounts RENAME COLUMN committed_credits TO committed_balance;
ALTER TABLE accounts RENAME COLUMN purchased_credits TO purchased_balance;
ALTER TABLE accounts RENAME COLUMN consumed_credits TO consumed_balance;
ALTER TABLE accounts RENAME COLUMN remaining_credits TO remaining_balance;

ALTER TABLE accounts 
  ALTER COLUMN committed_balance TYPE NUMERIC(10, 2),
  ALTER COLUMN purchased_balance TYPE NUMERIC(10, 2),
  ALTER COLUMN consumed_balance TYPE NUMERIC(10, 2),
  ALTER COLUMN remaining_balance TYPE NUMERIC(10, 2);

-- 2. Update lead_activities
ALTER TABLE lead_activities RENAME COLUMN credits_used TO amount_deducted;
ALTER TABLE lead_activities ALTER COLUMN amount_deducted TYPE NUMERIC(10, 2);

-- 3. Update metrics
ALTER TABLE metrics RENAME COLUMN credits_consumed TO balance_consumed;
ALTER TABLE metrics ALTER COLUMN balance_consumed TYPE NUMERIC(10, 2);

-- 4. Rename and update related tables
ALTER TABLE credit_commitments RENAME TO balance_commitments;
ALTER TABLE balance_commitments RENAME COLUMN committed_amount TO amount;
ALTER TABLE balance_commitments ALTER COLUMN amount TYPE NUMERIC(10, 2);
ALTER TABLE balance_commitments ALTER COLUMN previous_amount TYPE NUMERIC(10, 2);

ALTER TABLE credit_purchases RENAME TO balance_purchases;
ALTER TABLE balance_purchases ALTER COLUMN amount TYPE NUMERIC(10, 2);
ALTER TABLE balance_purchases ALTER COLUMN cumulative_total TYPE NUMERIC(10, 2);

ALTER TABLE credit_ledger RENAME TO balance_ledger;
ALTER TABLE balance_ledger ALTER COLUMN amount TYPE NUMERIC(10, 2);
ALTER TABLE balance_ledger ALTER COLUMN balance_after TYPE NUMERIC(10, 2);

-- 5. Update functions
CREATE OR REPLACE FUNCTION recompute_account_balance(p_account_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_purchased numeric(10, 2) := 0;
  v_consumed numeric(10, 2) := 0;
  v_committed numeric(10, 2) := 0;
BEGIN
  -- get total purchased
  SELECT COALESCE(SUM(amount), 0) INTO v_purchased
  FROM public.balance_purchases
  WHERE account_id = p_account_id;

  -- get total consumed
  SELECT COALESCE(SUM(amount_deducted), 0) INTO v_consumed
  FROM public.lead_activities
  WHERE account_id = p_account_id
    AND amount_deducted IS NOT NULL;

  -- get latest commitment
  SELECT COALESCE((
    SELECT amount
    FROM public.balance_commitments
    WHERE account_id = p_account_id
    ORDER BY effective_at DESC
    LIMIT 1
  ), 0) INTO v_committed;

  -- update accounts
  UPDATE public.accounts
  SET
    purchased_balance = v_purchased,
    consumed_balance = v_consumed,
    remaining_balance = v_purchased - v_consumed,
    committed_balance = v_committed
  WHERE id = p_account_id;
END;
$$;

-- Drop old trigger-related functions if they use old names
CREATE OR REPLACE FUNCTION trg_after_balance_purchase()
RETURNS trigger AS $$
BEGIN
  PERFORM recompute_account_balance(NEW.account_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-attach triggers to new table names
DROP TRIGGER IF EXISTS trg_credit_purchases_after_insert ON balance_purchases;
CREATE TRIGGER trg_balance_purchases_after_insert
  AFTER INSERT ON balance_purchases
  FOR EACH ROW
  EXECUTE FUNCTION trg_after_balance_purchase();

CREATE OR REPLACE FUNCTION trg_after_call_balance_used()
RETURNS trigger AS $$
BEGIN
  IF NEW.stage <> 'call' OR NEW.event_type <> 'call_completed' THEN
    RETURN NEW;
  END IF;
  IF NEW.amount_deducted IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND (OLD.amount_deducted IS NOT DISTINCT FROM NEW.amount_deducted) THEN
    RETURN NEW;
  END IF;

  PERFORM recompute_account_balance(NEW.account_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_lead_activities_credits_deduct ON lead_activities;
CREATE TRIGGER trg_lead_activities_balance_deduct
  AFTER INSERT OR UPDATE OF amount_deducted ON lead_activities
  FOR EACH ROW
  EXECUTE FUNCTION trg_after_call_balance_used();

-- Update the summary view
CREATE OR REPLACE VIEW account_balance_summary AS
SELECT
  a.id                   AS account_id,
  a.name                 AS account_name,
  a.status               AS account_status,
  a.committed_balance,
  a.purchased_balance,
  a.consumed_balance,
  a.remaining_balance,
  CASE WHEN a.purchased_balance > 0
    THEN ROUND(a.consumed_balance * 100.0 / a.purchased_balance, 2)
    ELSE 0
  END                    AS utilization_pct,
  bc.amount              AS latest_committed_amount,
  bc.effective_at        AS commitment_effective_at,
  (SELECT COUNT(*) FROM balance_purchases bp WHERE bp.account_id = a.id) AS purchase_count
FROM accounts a
LEFT JOIN LATERAL (
  SELECT amount, effective_at
  FROM balance_commitments
  WHERE account_id = a.id
  ORDER BY effective_at DESC
  LIMIT 1
) bc ON true;
