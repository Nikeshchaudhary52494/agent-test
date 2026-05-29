-- ============================================================
-- Phase 1.1: New Enum and Account Columns
-- ============================================================
CREATE TYPE account_status AS ENUM ('active', 'paused', 'inactive');

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS status account_status NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS committed_credits BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS purchased_credits BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS consumed_credits BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS remaining_credits BIGINT NOT NULL DEFAULT 0;

-- ============================================================
-- Phase 1.2: Credit Commitments Table & RLS
-- ============================================================
CREATE TABLE IF NOT EXISTS credit_commitments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  committed_amount bigint NOT NULL,
  previous_amount bigint NOT NULL,
  reason text,
  effective_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credit_commitments_account ON credit_commitments (account_id);

ALTER TABLE credit_commitments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "credit_commitments_select_tenant"
  ON credit_commitments FOR SELECT
  USING (account_id = (SELECT account_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "credit_commitments_insert_tenant"
  ON credit_commitments FOR INSERT
  WITH CHECK (account_id = (SELECT account_id FROM profiles WHERE id = auth.uid()));

-- ============================================================
-- Phase 1.3: Credit Purchases Table & RLS
-- ============================================================
CREATE TABLE IF NOT EXISTS credit_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  amount bigint NOT NULL,
  cumulative_total bigint NOT NULL,
  notes text,
  purchased_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credit_purchases_account ON credit_purchases (account_id);

ALTER TABLE credit_purchases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "credit_purchases_select_tenant"
  ON credit_purchases FOR SELECT
  USING (account_id = (SELECT account_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "credit_purchases_insert_tenant"
  ON credit_purchases FOR INSERT
  WITH CHECK (account_id = (SELECT account_id FROM profiles WHERE id = auth.uid()));

-- ============================================================
-- Phase 1.4: Credit Ledger Table & RLS
-- ============================================================
CREATE TYPE credit_ledger_type AS ENUM ('debit', 'credit');

CREATE TABLE IF NOT EXISTS credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  entry_type credit_ledger_type NOT NULL,
  amount bigint NOT NULL,
  balance_after bigint NOT NULL,
  reference_type text NOT NULL,
  reference_id uuid NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credit_ledger_account ON credit_ledger (account_id);

ALTER TABLE credit_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY "credit_ledger_select_tenant"
  ON credit_ledger FOR SELECT
  USING (account_id = (SELECT account_id FROM profiles WHERE id = auth.uid()));

-- ============================================================
-- Phase 1.5: Alter lead_activities
-- ============================================================
ALTER TABLE lead_activities
  ADD COLUMN IF NOT EXISTS credits_used BIGINT,
  ADD COLUMN IF NOT EXISTS omnidim_call_id INTEGER,
  ADD COLUMN IF NOT EXISTS call_cost NUMERIC;

CREATE UNIQUE INDEX IF NOT EXISTS idx_lead_activities_omnidim_call
  ON lead_activities (account_id, omnidim_call_id)
  WHERE omnidim_call_id IS NOT NULL;

-- ============================================================
-- Phase 1.6: Alter metrics
-- ============================================================
ALTER TABLE metrics
  ADD COLUMN IF NOT EXISTS credits_consumed BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS calls_duration_seconds_total BIGINT NOT NULL DEFAULT 0;

-- ============================================================
-- Phase 1.7: DB Function recompute_account_credit_balance
-- ============================================================
CREATE OR REPLACE FUNCTION recompute_account_credit_balance(p_account_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_purchased bigint := 0;
  v_consumed bigint := 0;
  v_committed bigint := 0;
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
-- Phase 1.8: Trigger after credit purchase
-- ============================================================
CREATE OR REPLACE FUNCTION trg_after_credit_purchase()
RETURNS trigger AS $$
BEGIN
  PERFORM recompute_account_credit_balance(NEW.account_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_credit_purchases_after_insert ON credit_purchases;
CREATE TRIGGER trg_credit_purchases_after_insert
  AFTER INSERT ON credit_purchases
  FOR EACH ROW
  EXECUTE FUNCTION trg_after_credit_purchase();

-- ============================================================
-- Phase 1.9: Trigger after call credits deducted
-- ============================================================
-- NOTE: WHEN clause cannot reference OLD on INSERT events in Postgres.
-- The full guard logic is inside the function body using TG_OP instead.
CREATE OR REPLACE FUNCTION trg_after_call_credits_used()
RETURNS trigger AS $$
BEGIN
  -- Only fire for call_completed rows with credits_used set
  IF NEW.stage <> 'call' OR NEW.event_type <> 'call_completed' THEN
    RETURN NEW;
  END IF;
  IF NEW.credits_used IS NULL THEN
    RETURN NEW;
  END IF;
  -- On UPDATE, only fire if credits_used actually changed
  IF TG_OP = 'UPDATE' AND (OLD.credits_used IS NOT DISTINCT FROM NEW.credits_used) THEN
    RETURN NEW;
  END IF;

  PERFORM recompute_account_credit_balance(NEW.account_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_lead_activities_credits_deduct ON lead_activities;
CREATE TRIGGER trg_lead_activities_credits_deduct
  AFTER INSERT OR UPDATE OF credits_used ON lead_activities
  FOR EACH ROW
  EXECUTE FUNCTION trg_after_call_credits_used();

-- ============================================================
-- Phase 1.10: Validation function
-- ============================================================
CREATE OR REPLACE FUNCTION validate_purchased_within_committed(p_account_id uuid)
RETURNS boolean AS $$
DECLARE
  v_purchased bigint := 0;
  v_committed bigint := 0;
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
-- Phase 1.11: Account Credit Summary View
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
    THEN ROUND(a.consumed_credits * 100.0 / a.purchased_credits, 2)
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
