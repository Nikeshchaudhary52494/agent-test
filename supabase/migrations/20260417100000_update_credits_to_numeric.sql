-- ============================================================
-- Update Credits Architecture to Fractional Scale
-- ============================================================

-- 1. Drop view dependent on these columns FIRST
DROP VIEW IF EXISTS account_credit_summary;

-- 1b. Drop trigger dependent on credits_used column
DROP TRIGGER IF EXISTS trg_lead_activities_credits_deduct ON lead_activities;

-- 2. Alter Tables to change column types from BIGINT to NUMERIC
ALTER TABLE accounts
  ALTER COLUMN committed_credits TYPE NUMERIC,
  ALTER COLUMN purchased_credits TYPE NUMERIC,
  ALTER COLUMN consumed_credits TYPE NUMERIC,
  ALTER COLUMN remaining_credits TYPE NUMERIC;

ALTER TABLE credit_commitments
  ALTER COLUMN committed_amount TYPE NUMERIC,
  ALTER COLUMN previous_amount TYPE NUMERIC;

ALTER TABLE credit_purchases
  ALTER COLUMN amount TYPE NUMERIC,
  ALTER COLUMN cumulative_total TYPE NUMERIC;

ALTER TABLE credit_ledger
  ALTER COLUMN amount TYPE NUMERIC,
  ALTER COLUMN balance_after TYPE NUMERIC;

ALTER TABLE lead_activities
  ALTER COLUMN credits_used TYPE NUMERIC;

-- 2b. Recreate trigger dependent on credits_used column
CREATE TRIGGER trg_lead_activities_credits_deduct
  AFTER INSERT OR UPDATE OF credits_used ON lead_activities
  FOR EACH ROW
  EXECUTE FUNCTION trg_after_call_credits_used();

ALTER TABLE metrics
  ALTER COLUMN credits_consumed TYPE NUMERIC;

-- ============================================================
-- 3. Re-Create DB Function recompute_account_credit_balance
-- ============================================================
CREATE OR REPLACE FUNCTION recompute_account_credit_balance(p_account_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_purchased numeric := 0;
  v_consumed numeric := 0;
  v_committed numeric := 0;
BEGIN
  -- get total purchased
  SELECT COALESCE(SUM(amount), 0) INTO v_purchased
  FROM public.credit_purchases
  WHERE account_id = p_account_id;

  -- get total consumed
  SELECT COALESCE(SUM(credits_used), 0) INTO v_consumed
  FROM public.lead_activities
  WHERE account_id = p_account_id
    AND credits_used IS NOT NULL;

  -- get latest commitment
  SELECT COALESCE((
    SELECT committed_amount
    FROM public.credit_commitments
    WHERE account_id = p_account_id
    ORDER BY effective_at DESC
    LIMIT 1
  ), 0) INTO v_committed;

  -- update accounts
  UPDATE public.accounts
  SET
    purchased_credits = v_purchased,
    consumed_credits = v_consumed,
    remaining_credits = v_purchased - v_consumed,
    committed_credits = v_committed
  WHERE id = p_account_id;
END;
$$;

-- ============================================================
-- 4. Re-Create Validation function
-- ============================================================
CREATE OR REPLACE FUNCTION validate_purchased_within_committed(p_account_id uuid)
RETURNS boolean AS $$
DECLARE
  v_purchased numeric := 0;
  v_committed numeric := 0;
BEGIN
  SELECT purchased_credits, committed_credits
  INTO v_purchased, v_committed
  FROM public.accounts
  WHERE id = p_account_id;

  IF v_purchased >= v_committed THEN
    RAISE EXCEPTION 'Purchased credits limit (%) exceeded or reached.', v_committed;
  END IF;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- 5. Re-Create Account Credit Summary View
-- ============================================================
CREATE OR REPLACE VIEW account_credit_summary AS
SELECT
  a.id                   AS account_id,
  a.name                 AS account_name,
  a.status               AS account_status,
  a.committed_credits,
  a.purchased_credits,
  a.consumed_credits,
  a.remaining_credits,
  CASE WHEN a.purchased_credits > 0
    THEN ROUND((a.consumed_credits * 100.0) / a.purchased_credits, 2)
    ELSE 0
  END                    AS utilization_pct,
  cc.committed_amount    AS latest_committed_amount,
  cc.effective_at        AS commitment_effective_at,
  (SELECT COUNT(*) FROM credit_purchases cp WHERE cp.account_id = a.id) AS purchase_count
FROM accounts a
LEFT JOIN LATERAL (
  SELECT committed_amount, effective_at
  FROM credit_commitments
  WHERE account_id = a.id
  ORDER BY effective_at DESC
  LIMIT 1
) cc ON true;
