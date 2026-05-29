---THIS MIGRATION WAS RUN THROUGH SQL EDITOR -- NOT AVAILABLE IN MIGRATION HISTORY---
-- 1. Rename columns to match application code (Idempotent)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='campaigns' AND column_name='leads_completed') THEN
    ALTER TABLE campaigns RENAME COLUMN leads_completed TO completed_leads;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='campaigns' AND column_name='leads_failed') THEN
    ALTER TABLE campaigns RENAME COLUMN leads_failed TO failed_leads;
  END IF;
END $$;

-- 2. Add missing executed_at column
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS executed_at timestamptz;

-- 3. Fix RPC param names to match what the webhook sends
DROP FUNCTION IF EXISTS increment_campaign_counter(uuid, text);

CREATE OR REPLACE FUNCTION increment_campaign_counter(
  target_campaign_id uuid,
  column_name text
) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  -- Prevent SQL injection by validating the column name
  IF column_name NOT IN ('completed_leads', 'failed_leads', 'leads_called') THEN
    RAISE EXCEPTION 'Invalid column name: %', column_name;
  END IF;

  EXECUTE format(
    'UPDATE campaigns SET %I = %I + 1, updated_at = now() WHERE id = $1',
    column_name, column_name
  ) USING target_campaign_id;

  -- Auto-complete the campaign if all leads are processed
  UPDATE campaigns 
  SET status = 'completed' 
  WHERE id = target_campaign_id AND (completed_leads + failed_leads >= total_leads) AND total_leads > 0;
END;
$$;
