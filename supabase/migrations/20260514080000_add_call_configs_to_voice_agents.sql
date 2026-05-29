-- Migration to add idle_config and response_config to voice_agents
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS idle_config JSONB DEFAULT '{
  "threshold": 10,
  "first": {"type": "dynamic", "message": ""},
  "second": {"type": "dynamic", "message": ""},
  "last": {"message": "I''ll leave you for now. Have a nice day!"}
}';

ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS response_config JSONB DEFAULT '{
  "fillerPhrases": false,
  "personality": "Friendly & Helpful"
}';
