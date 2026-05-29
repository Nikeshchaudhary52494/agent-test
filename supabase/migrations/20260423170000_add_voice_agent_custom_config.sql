--THIS MIGRATION WAS RUN DIRECTLY IN THE SQL EDITOR OF SUPABASE || NOT PRESENT IN SUPABASE DASHBOARD MIGRATION HISTORY ---

CREATE TABLE voice_agent_custom_config (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id                BIGINT NOT NULL REFERENCES voice_agents(id) ON DELETE CASCADE,

  -- TTS
  custom_tts_provider     TEXT    DEFAULT 'cartesia',
  custom_tts_voice_id     TEXT,
  custom_tts_voice_name   TEXT,
  custom_tts_speed        FLOAT   DEFAULT 1.0,
  custom_tts_model        TEXT    DEFAULT 'sonic-3',

  -- LLM
  custom_llm_provider     TEXT    DEFAULT 'openai',
  custom_llm_model        TEXT    DEFAULT 'gpt-4.1-mini',
  custom_llm_temperature  FLOAT   DEFAULT 0.7,
  custom_llm_streaming    BOOLEAN DEFAULT true,

  -- STT
  custom_stt_provider     TEXT    DEFAULT 'deepgram_stream',
  custom_stt_model        TEXT    DEFAULT 'nova-3',
  custom_stt_language     TEXT    DEFAULT 'en',
  custom_stt_silence_ms   INTEGER DEFAULT 100,
  custom_stt_noise        BOOLEAN DEFAULT true,
  custom_stt_numerals     BOOLEAN DEFAULT true,
  custom_stt_smart_fmt    BOOLEAN DEFAULT true,
  custom_stt_diarize      BOOLEAN DEFAULT false,
  custom_stt_interruption BOOLEAN DEFAULT true,

  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now(),

  UNIQUE(agent_id)
);

-- ================================
-- 2. ENABLE RLS
-- ================================
ALTER TABLE voice_agent_custom_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all on voice_agent_custom_config"
ON voice_agent_custom_config
FOR ALL
USING (true)
WITH CHECK (true);

