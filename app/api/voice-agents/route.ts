import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { createAgent } from "@/lib/omnidim/client";
import {
  getAccountAgentContext,
} from "@/lib/account/agent-context";

export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { agentIds, accountId } = await getAccountAgentContext(supabase, user);
    if (!accountId) {
      return NextResponse.json({ agents: [], accountId: null });
    }

    // 1. Fetch local agents
    const { data: dbAgents, error } = await supabase
      .from("voice_agents")
      .select(`
        *,
        voice_agent_custom_config (
          custom_llm_model,
          custom_tts_voice_name
        ),
        campaigns (
          id
        )
      `)
      .eq("account_id", accountId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[api/voice-agents] DB Error:", error);
      return NextResponse.json({ error: "Failed to fetch agents" }, { status: 500 });
    }

    // 2. Format for UI
    const agents = dbAgents.map((a: any) => {
      const config = Array.isArray(a.voice_agent_custom_config) 
        ? a.voice_agent_custom_config[0] 
        : a.voice_agent_custom_config;
      
      // Use languages array if available, otherwise fallback to language string
      const languageDisplay = a.languages && a.languages.length > 0 
        ? a.languages.join(", ") 
        : (a.language || "English");

      return {
        id: a.id,
        name: a.name,
        language: languageDisplay,
        llm: config?.custom_llm_model || a.llm_provider || "unknown",
        voice: config?.custom_tts_voice_name || a.voice_provider || "unknown",
        kbFiles: 0,
        search: a.is_web_search_enabled ? "On" : "Off",
        hasAdvancedExtraction: a.has_advanced_extraction ?? false,
        hasAgentPerformance: a.has_agent_performance ?? true,
        postCall: (a.has_advanced_extraction || a.has_agent_performance) ? "True" : "False",
        integrations: a.integrations,
        status: (a.campaigns && a.campaigns.length > 0) ? "live" : "draft",
        createdAt: a.created_at,
        updatedAt: a.updated_at,
      };
    });

    return NextResponse.json({ agents, accountId });
  } catch (err) {
    console.error("[api/voice-agents] GET Runtime Exception:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    if (!accountId) {
      return NextResponse.json({ error: "No account associated with user" }, { status: 400 });
    }
    const body = await req.json();

    const { name, welcomeMessage, persona, mainTask } = body;
    if (!name) {
      return NextResponse.json({ error: "Agent name is required" }, { status: 400 });
    }

    const language = "English";
    const llmProvider = "openai";
    const voiceProvider = "sarvam";

    // 1. Create in Local DB
    const { data: agent, error: dbError } = await supabase
      .from("voice_agents")
      .insert({
        account_id: accountId,
        name: name.trim(),
        language,
        languages: ["English"],
        llm_provider: llmProvider,
        voice_provider: voiceProvider,
        welcome_message: welcomeMessage || "Hello! How can I help you today?",
        prompt: `Persona: ${persona || ""}\nTask: ${mainTask || ""}`,
        is_gemini_native: false,
        is_dynamic: true,
        is_interruptible: true,
        post_call_action: {
          webhook: {
            enabled: true,
            url: "https://platform.thinklylabs.com/api/webhooks/omnidim"
          }
        }
      })
      .select()
      .single();

    if (dbError) {
      console.error("[api/voice-agents] DB Error:", dbError);
      return NextResponse.json({ error: "Failed to create agent record" }, { status: 500 });
    }

    // 2. Create default custom config row
    const { error: configError } = await supabase
      .from("voice_agent_custom_config")
      .insert({
        agent_id: agent.id,
        custom_llm_provider: "openai",
        custom_llm_model: "gpt-4o-mini",
        custom_tts_provider: "sarvam",
        custom_tts_voice_id: "arya",
        custom_tts_voice_name: "arya",
        custom_tts_model: "bulbul:v2",
        custom_stt_provider: "deepgram_stream",
        custom_stt_model: "nova-3",
        custom_stt_language: "en"
      });
    
    if (configError) {
      console.error("[api/voice-agents] Custom Config Insert Failed:", configError);
    }

    // 2b. Create initial conversational flows (Persona and Task) locally
    const { error: flowsError } = await supabase
      .from("agent_conversational_flows")
      .insert([
        {
          agent_id: agent.id,
          title: "Persona",
          content: persona || "You are a professional voice assistant.",
          sort_order: 0,
          is_enabled: true
        },
        {
          agent_id: agent.id,
          title: "Task",
          content: mainTask || "Your task is to assist users with their inquiries.",
          sort_order: 1,
          is_enabled: true
        }
      ]);

    if (flowsError) {
      console.error("[api/voice-agents] Initial Flows Insert Failed:", flowsError);
    }

      // 3. Sync with Omnidimension
      let omnidimAgentId: string | undefined;
      let omnidimAgentName: string | undefined;

      try {
        console.log("[api/voice-agents] Syncing with Omnidim...");
        const webhookBaseUrl = process.env.WEBHOOK_BASE_URL || "https://platform.thinklylabs.com";
        const webhookSecret = process.env.OMNIDIM_WEBHOOK_SECRET || "";
        const webhookUrl = `${webhookBaseUrl}/api/webhooks/omnidim${webhookSecret ? `?secret=${webhookSecret}` : ""}`;
        const omnidimAgent = await createAgent({
          name: name.trim(),
          welcome_message: welcomeMessage || "Hello! How can I help you today?",
          languages: ["English (India)"],
          context_breakdown: [
            {
              title: "Persona",
              body: persona || "You are a professional voice assistant.",
              is_enabled: true
            },
            {
              title: "Task",
              body: mainTask || "Your task is to assist users with their inquiries.",
              is_enabled: true
            }
          ],
          transcriber: {
            provider: "deepgram_stream",
            model: "nova-3",
            silence_timeout_ms: 400
          },
          model: {
            model: "gpt-4o-mini",
            temperature: 0.7
          },
          voice: {
            provider: "sarvam",
            voice_id: "arya",
            speed: 1,
            model: "bulbul:v2"
          },
          post_call_actions: {
            webhook: {
              enabled: true,
              url: webhookUrl,
              include: ["summary", "extracted_variables", "fullConversation", "sentiment"],
              extracted_variables: (function() {
                const vars = [];
                if (body.hasAdvancedExtraction && body.extractionConfig && Array.isArray(body.extractionConfig)) {
                  vars.push(...body.extractionConfig.map((f: any) => ({
                    key: f.name || f.key,
                    prompt: f.description || f.prompt 
                  })));
                }
                // Default hasAgentPerformance to true for new agents
                if (body.hasAgentPerformance !== false) {
                  vars.push(
                    { key: "agent_tone", prompt: "Rate the agent's tone from 1-10 (Friendly, professional vs rude, robotic)." },
                    { key: "script_adherence", prompt: "Rate how well the agent followed the script/guidelines from 1-10." },
                    { key: "cross_sell", prompt: "Rate the agent's attempt to cross-sell or offer additional value from 1-10." },
                    { key: "faq_accuracy", prompt: "Rate the accuracy of the agent's answers to user questions from 1-10." }
                  );
                }
                return vars;
              })()
            }
          }
        });
        omnidimAgentId = String(omnidimAgent.id);
        omnidimAgentName = omnidimAgent.name;

        // Update local record with Omnidimension ID
        await supabase
          .from("voice_agents")
          .update({
            omnidim_agent_id: omnidimAgentId,
            omnidim_agent_name: omnidimAgentName,
          })
          .eq("id", agent.id);
      } catch (provisioningError) {
        console.error("[api/voice-agents] Omnidim Sync Failed (non-fatal):", provisioningError);
      }

      return NextResponse.json({
        id: agent.id,
        omnidim_agent_id: omnidimAgentId,
        name: name.trim(),
        language: "English (India)",
        llm: "gpt-4o-mini",
        voice: "Arya",
        kbFiles: 0,
        search: "Off",
        status: "draft",
        postCall: "True",
        hasAdvancedExtraction: false,
        hasAgentPerformance: true,
        createdAt: agent.created_at,
        updatedAt: agent.updated_at,
      });
  } catch (err) {
    console.error("[api/voice-agents] Runtime post error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
