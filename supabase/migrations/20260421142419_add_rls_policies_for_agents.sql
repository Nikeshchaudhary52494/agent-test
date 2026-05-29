-- ================================
-- VOICE AGENTS
-- ================================
CREATE POLICY "Allow all on voice_agents"
ON voice_agents
FOR ALL
USING (true)
WITH CHECK (true);

-- ================================
-- CONVERSATIONAL FLOWS
-- ================================
CREATE POLICY "Allow all on agent_conversational_flows"
ON agent_conversational_flows
FOR ALL
USING (true)
WITH CHECK (true);

-- ================================
-- CALL LOGS
-- ================================
CREATE POLICY "Allow all on call_logs"
ON call_logs
FOR ALL
USING (true)
WITH CHECK (true);