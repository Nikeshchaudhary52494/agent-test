--- THIS MIGRATION IS NOT ABAILABLE IN THE MIGRATION HISTORY SINCE IT WAS RUN LOCALLY THROUGH THE SUPABASE SQL EDITOR ----

-- ── 1. Register integration type ──────────────────────────────────────────────
INSERT INTO integration_catalog (provider, display_name, category, description)
VALUES (
  'crm_webhook',
  'CRM Webhook',
  'Data Export',
  'Push completed call data, transcripts, and AI insights to your CRM in real time'
) ON CONFLICT (provider) DO NOTHING;

-- ── 2. Delivery audit log ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS crm_webhook_deliveries (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id       uuid        NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  call_id          text        NOT NULL,   -- Omnidim body.id (idempotency anchor)
  event_type       text        NOT NULL DEFAULT 'call.completed',
  webhook_url      text        NOT NULL,
  request_payload  jsonb       NOT NULL,
  response_code    int,
  response_body    text,
  status           text        NOT NULL DEFAULT 'pending'
                               CHECK (status IN ('pending', 'sent', 'failed')),
  attempts         int         NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  delivered_at     timestamptz,

  -- Idempotency: one successful delivery per (account, event_type, call)
  UNIQUE (account_id, event_type, call_id)
);

CREATE INDEX IF NOT EXISTS idx_crm_deliveries_account ON crm_webhook_deliveries (account_id);
CREATE INDEX IF NOT EXISTS idx_crm_deliveries_status  ON crm_webhook_deliveries (status);

-- RLS
ALTER TABLE crm_webhook_deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "crm_deliveries_select_tenant" ON crm_webhook_deliveries;
CREATE POLICY "crm_deliveries_select_tenant"
  ON crm_webhook_deliveries FOR SELECT
  USING (account_id = (SELECT account_id FROM profiles WHERE id = auth.uid()));
