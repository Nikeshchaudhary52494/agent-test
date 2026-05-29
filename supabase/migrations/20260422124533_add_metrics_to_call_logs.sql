-- Add a single JSONB metrics column to call_logs table
ALTER TABLE call_logs 
ADD COLUMN IF NOT EXISTS metrics JSONB DEFAULT '{}'::jsonb;

-- Optional: Add a comment
COMMENT ON COLUMN call_logs.metrics IS 'Latency information (latency, think_time, pipeline_delay) stored as JSON';
