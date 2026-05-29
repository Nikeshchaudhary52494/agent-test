-- ============================================================
-- Email Verification System
-- OTP storage and verification tracking
-- ============================================================

CREATE TABLE IF NOT EXISTS public.email_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  email text NOT NULL,
  otp_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz NULL,
  attempt_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Index for fast lookup during verification and rate limiting
CREATE INDEX IF NOT EXISTS idx_email_verifications_lookup 
  ON public.email_verifications (account_id, email, expires_at);

-- Enable RLS
ALTER TABLE public.email_verifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "email_verifications_select_tenant"
  ON public.email_verifications FOR SELECT
  USING (account_id = (SELECT account_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "email_verifications_insert_tenant"
  ON public.email_verifications FOR INSERT
  WITH CHECK (account_id = (SELECT account_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "email_verifications_update_tenant"
  ON public.email_verifications FOR UPDATE
  USING (account_id = (SELECT account_id FROM public.profiles WHERE id = auth.uid()));

-- Comment for clarity
COMMENT ON TABLE public.email_verifications IS 'Stores hashed OTPs for email verification with attempt tracking and expiry.';

-- ============================================================
-- Secure the account_credit_summary view
-- ============================================================

-- Redefine view with tenant isolation filter to ensure it respects RLS-like logic
CREATE OR REPLACE VIEW public.account_credit_summary AS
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
  (SELECT COUNT(*) FROM public.credit_purchases cp WHERE cp.account_id = a.id) AS purchase_count
FROM public.accounts a
LEFT JOIN LATERAL (
  SELECT committed_amount, effective_at
  FROM public.credit_commitments
  WHERE account_id = a.id
  ORDER BY effective_at DESC
  LIMIT 1
) cc ON true
WHERE a.id = (SELECT account_id FROM public.profiles WHERE id = auth.uid());

COMMENT ON VIEW public.account_credit_summary IS 'Secure tenant-isolated view for account credit statistics.';
