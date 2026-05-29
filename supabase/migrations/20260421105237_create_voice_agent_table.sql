-- ================================
-- 1. VOICE AGENTS TABLE
-- ================================
CREATE TABLE voice_agents (
    id BIGINT GENERATED ALWAYS AS IDENTITY (START WITH 100000) PRIMARY KEY,

    account_id UUID NOT NULL, -- keep UUID if using Supabase auth

    name VARCHAR(255) NOT NULL,
    language VARCHAR(100) NOT NULL, 
    
    is_gemini_native BOOLEAN DEFAULT false, 
    llm_provider VARCHAR(100), 
    voice_provider VARCHAR(100), 
    is_web_search_enabled BOOLEAN DEFAULT false,
    
    welcome_message TEXT,
    is_dynamic BOOLEAN DEFAULT true,
    is_interruptible BOOLEAN DEFAULT true,
    
    post_call_action VARCHAR(100), 
    integrations JSONB, 
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_voice_agents_account_id 
ON voice_agents(account_id);


-- ================================
-- 2. CONVERSATIONAL FLOWS TABLE
-- ================================
CREATE TABLE agent_conversational_flows (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    agent_id BIGINT NOT NULL 
    REFERENCES voice_agents(id) ON DELETE CASCADE,
    
    title VARCHAR(255) NOT NULL,
    content TEXT,
    
    is_enabled BOOLEAN DEFAULT true,
    sort_order INTEGER NOT NULL, 
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_conversational_flows_agent_id 
ON agent_conversational_flows(agent_id);


-- ================================
-- 3. CALL LOGS TABLE
-- ================================
CREATE TABLE call_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    session_id BIGINT NOT NULL,

    agent_id BIGINT NOT NULL 
    REFERENCES voice_agents(id) ON DELETE CASCADE,

    participant_id TEXT NOT NULL,
    transcription_text TEXT NOT NULL,
    is_user BOOLEAN NOT NULL DEFAULT true,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_call_logs_session_id 
ON call_logs(session_id);

CREATE INDEX idx_call_logs_agent_id 
ON call_logs(agent_id);


-- ================================
-- 4. ENABLE RLS
-- ================================
ALTER TABLE voice_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_conversational_flows ENABLE ROW LEVEL SECURITY;
ALTER TABLE call_logs ENABLE ROW LEVEL SECURITY;