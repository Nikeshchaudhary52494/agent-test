---THIS MIGRATION WAS RUN THROUGH SQL EDITOR -- NOT AVAILABLE IN MIGRATION HISTORY---

CREATE OR REPLACE FUNCTION increment_campaign_counter(
  target_campaign_id uuid,
  column_name text
) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF column_name NOT IN ('completed_leads', 'failed_leads', 'leads_called') THEN
    RAISE EXCEPTION 'Invalid column name: %', column_name;
  END IF;

  EXECUTE format(
    'UPDATE campaigns SET %I = %I + 1, updated_at = now() WHERE id = $1',
    column_name, column_name
  ) USING target_campaign_id;

  -- Auto-complete only for batch campaigns (not webhook campaigns)
  UPDATE campaigns
  SET status = 'completed'
  WHERE id = target_campaign_id
    AND campaign_type != 'webhook'
    AND (completed_leads + failed_leads >= total_leads)
    AND total_leads > 0;
END;
$$;
