-- Migration to add dedicated columns for extraction toggles

-- 1. Add dedicated columns to voice_agents
ALTER TABLE voice_agents 
ADD COLUMN IF NOT EXISTS has_agent_performance BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS has_advanced_extraction BOOLEAN DEFAULT false;
