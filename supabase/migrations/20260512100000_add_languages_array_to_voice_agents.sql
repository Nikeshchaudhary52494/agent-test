-- Add languages array column to voice_agents table
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS languages TEXT[] DEFAULT '{}';

-- Migration to populate languages from the old language column if empty
UPDATE voice_agents SET languages = ARRAY[language] WHERE languages = '{}' AND language IS NOT NULL AND language != '';
