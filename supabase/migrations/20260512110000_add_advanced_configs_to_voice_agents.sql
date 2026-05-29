-- Add missing configuration columns to voice_agents to align with Omnidim spec
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS call_type VARCHAR(20) DEFAULT 'Outgoing';
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS transfer_config JSONB DEFAULT '{"enabled": false, "transfer_options": []}';
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS end_call_config JSONB DEFAULT '{"enabled": false, "condition": "", "message": ""}';
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS background_track_config JSONB DEFAULT '{"enabled": false, "name": "call_center", "volume": 0.2}';
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS voicemail_config JSONB DEFAULT '{"enabled": false, "message": ""}';
ALTER TABLE voice_agents ADD COLUMN IF NOT EXISTS initial_ringing_sound_enabled BOOLEAN DEFAULT false;
