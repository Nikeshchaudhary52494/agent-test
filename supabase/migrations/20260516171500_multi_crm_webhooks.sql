-- Migration: Support Multiple CRM Webhooks (Safe Data Transformation)
-- Date: 2026-05-16
-- Description: Migrates legacy single-URL configs to the new array-based format and adds performance indexing.

-- 1. Add a composite index for fast multi-endpoint idempotency checks
CREATE INDEX IF NOT EXISTS idx_crm_webhook_deliveries_call_url 
ON crm_webhook_deliveries (call_id, webhook_url);

-- 2. Safe Data Transformation for Integrations Table
-- Converts { "webhook_url": "...", "signing_secret": "..." } 
-- TO { "webhooks": [{ "id": "legacy-primary", "url": "...", "signing_secret": "...", "name": "Default Webhook" }] }
DO $$ 
BEGIN
    UPDATE integrations
    SET config = jsonb_build_object(
        'webhooks', jsonb_build_array(
            jsonb_build_object(
                'id', 'legacy-primary',
                'name', 'Default Webhook',
                'url', config->>'webhook_url',
                'signing_secret', config->>'signing_secret',
                'enabled_at', COALESCE(config->>'enabled_at', NOW()::text)
            )
        )
    )
    WHERE provider = 'crm_webhook' 
      AND config ? 'webhook_url' 
      AND NOT config ? 'webhooks';
END $$;

COMMENT ON INDEX idx_crm_webhook_deliveries_call_url IS 'Optimizes multi-webhook dispatch idempotency checks.';
