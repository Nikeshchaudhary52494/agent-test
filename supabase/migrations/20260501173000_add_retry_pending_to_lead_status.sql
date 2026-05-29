--THIS MIGRATION WAS MANUALLY RUN IN SQL EDITOR -- 
-- ── Add retry_pending to lead_status ──────────────────────────────────────────
ALTER TYPE lead_status ADD VALUE IF NOT EXISTS 'retry_pending';

-- ── Add retry_count to campaign_leads ───────────────────────────────────────
ALTER TABLE campaign_leads ADD COLUMN IF NOT EXISTS retry_count int NOT NULL DEFAULT 0;
