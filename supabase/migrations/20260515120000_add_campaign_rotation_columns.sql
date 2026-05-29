-- Add columns for phone number rotation pool
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS outbound_numbers int[] DEFAULT '{}';
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS calls_per_number int DEFAULT 1;

-- Backfill outbound_numbers with the primary omnidim_phone_id if empty
UPDATE campaigns 
SET outbound_numbers = ARRAY[omnidim_phone_id] 
WHERE (outbound_numbers IS NULL OR cardinality(outbound_numbers) = 0) 
  AND omnidim_phone_id IS NOT NULL;
