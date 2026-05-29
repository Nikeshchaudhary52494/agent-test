-- Add missing prompt column to voice_agents table
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS prompt TEXT;
