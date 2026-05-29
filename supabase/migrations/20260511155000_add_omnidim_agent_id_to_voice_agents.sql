-- Add omnidim_agent_id and omnidim_agent_name to voice_agents
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS omnidim_agent_id TEXT;
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS omnidim_agent_name TEXT;

-- Index for performance when syncing
CREATE INDEX IF NOT EXISTS idx_voice_agents_omnidim_agent_id ON voice_agents(omnidim_agent_id);
