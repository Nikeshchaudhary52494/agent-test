-- Migration: Add agent_id to campaigns table
-- Link campaigns back to our local voice_agents table for better mapping.

ALTER TABLE campaigns ADD COLUMN agent_id bigint REFERENCES voice_agents(id) ON DELETE SET NULL;

-- Create an index for performance
CREATE INDEX idx_campaigns_agent_id ON campaigns(agent_id);
