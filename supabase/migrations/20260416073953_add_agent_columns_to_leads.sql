-- Add `agent_id` column to leads.
-- Note: `agent_name` was part of the original schema, so we do not need to add it here.
ALTER TABLE public.leads 
ADD COLUMN IF NOT EXISTS agent_id text;
