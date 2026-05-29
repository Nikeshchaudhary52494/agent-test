-- ============================================================
-- Add billing_rate to accounts
-- ============================================================

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS billing_rate NUMERIC(10, 2) NOT NULL DEFAULT 6.00;

COMMENT ON COLUMN accounts.billing_rate IS 'The amount charged per minute for telephony services (in currency units).';
