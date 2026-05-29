import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { updateAgent, deleteAgent } from "@/lib/omnidim/client";

const LANGUAGE_MAP: Record<string, string> = {
  "English (American)": "en-US",
  "English (India)": "en-IN",
  "English (Australian)": "en-AU",
  "English (British)": "en-GB",
  "English": "en",
  "Hindi": "hi",
  "Bengali": "bn",
  "Gujarati": "gu",
  "Tamil": "ta",
  "Telugu": "te",
  "Marathi": "mr",
  "Kannada": "kn",
  "Spanish": "es",
};

function mapLanguage(lang: string | undefined): string | undefined {
  if (!lang) return undefined;
  return LANGUAGE_MAP[lang] || lang;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { agentId } = await params;

    const { data: agent, error } = await supabase
      .from("voice_agents")
      .select("*")
      .eq("id", agentId)
      .single();

    if (error) {
      console.error(`[api/voice-agents/${agentId}] GET Error:`, error);
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    const { data: flowsData, error: flowsError } = await supabase
      .from("agent_conversational_flows")
      .select("*")
      .eq("agent_id", agentId)
      .order("sort_order", { ascending: true });

    const { data: customConfig } = await supabase
      .from("voice_agent_custom_config")
      .select("*")
      .eq("agent_id", agentId)
      .maybeSingle();

    return NextResponse.json({
      id: agent.id,
      name: agent.name,
      language: agent.language || "English",
      languages: agent.languages && agent.languages.length > 0 ? agent.languages : ["English"],
      llm: agent.llm_provider || "openai",
      voice: agent.voice_provider || "sarvam",
      prompt: agent.prompt || "",
      welcomeMessage: agent.welcome_message || "",
      isDynamic: (agent.is_dynamic === null || agent.is_dynamic === undefined) ? true : agent.is_dynamic,
      isInterruptible: (agent.is_interruptible === null || agent.is_interruptible === undefined) ? true : agent.is_interruptible,
      isGeminiNative: agent.is_gemini_native ?? false,
      kbFiles: 0,
      search: agent.is_web_search_enabled ? "On" : "Off",
      postCall: agent.post_call_action,
      integrations: agent.integrations,
      omnidim_agent_id: agent.omnidim_agent_id,
      omnidim_agent_name: agent.omnidim_agent_name,
      flows: flowsData?.map((f: any, idx: number) => ({
         id: f.id.toString(), 
         title: f.title,
         content: f.content,
         enabled: f.is_enabled !== false
      })) || [],
      customTtsProvider:    customConfig?.custom_tts_provider    ?? "sarvam",
      customTtsVoiceId:     customConfig?.custom_tts_voice_id    ?? "Abhilash",
      customTtsVoiceName:   customConfig?.custom_tts_voice_name  ?? "Abhilash",
      customTtsSpeed:       customConfig?.custom_tts_speed       ?? 1.0,
      customTtsModel:       customConfig?.custom_tts_model       ?? "sonic-3",
      customLlmProvider:    customConfig?.custom_llm_provider    ?? "openai",
      customLlmModel:       customConfig?.custom_llm_model       ?? "gpt-4o-mini",
      customLlmTemperature: customConfig?.custom_llm_temperature ?? 0.7,
      customLlmStreaming:   customConfig?.custom_llm_streaming   ?? true,
      customSttProvider:    customConfig?.custom_stt_provider    ?? "deepgram_stream",
      customSttModel:       customConfig?.custom_stt_model       ?? "nova-3",
      customSttLanguage:    customConfig?.custom_stt_language    ?? "en",
      customSttSilenceMs:   customConfig?.custom_stt_silence_ms  ?? 400,
      customSttNoise:       customConfig?.custom_stt_noise       ?? true,
      customSttNumerals:    customConfig?.custom_stt_numerals    ?? true,
      customSttSmartFmt:    customConfig?.custom_stt_smart_fmt   ?? true,
      customSttDiarize:     customConfig?.custom_stt_diarize     ?? false,
      customSttInterruption:customConfig?.custom_stt_interruption ?? true,
      idleConfig: agent.idle_config ?? { 
        threshold: 10, 
        first: { type: 'dynamic', message: '' }, 
        second: { type: 'dynamic', message: '' }, 
        last: { message: "I'll leave you for now. Have a nice day!" } 
      },
      responseConfig: agent.response_config ?? { 
        fillerPhrases: false, 
        personality: "Friendly & Helpful" 
      },
      extractionConfig: agent.integrations?.extraction_config || [],
      hasAdvancedExtraction: agent.has_advanced_extraction ?? false,
      hasAgentPerformance: agent.has_agent_performance ?? true,
      callType: agent.call_type ?? "Outgoing",
      transferConfig: agent.transfer_config ?? { enabled: false, customApiTransfer: false, transfer_options: [] },
      endCallConfig: agent.end_call_config ?? { enabled: true, condition: "", message: "", maxDuration: 600 },
      backgroundTrackConfig: agent.background_track_config ?? { enabled: false, name: "call_center", volume: 0.2 },
      voicemailConfig: agent.voicemail_config ?? { enabled: false, message: "" },
      initialRingingSoundEnabled: agent.initial_ringing_sound_enabled ?? false,
    });


  } catch (err) {
    console.error(`[api/voice-agents/[id]] Runtime Exception:`, err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { agentId } = await params;
    const body = await req.json();

    console.log(`[PATCH /api/voice-agents/${agentId}] Received updates:`, JSON.stringify(body, null, 2));

    // ── 1. Update voice_agents Table ──────────────────────────
    const updates: any = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) updates.name = body.name;
    if (body.language !== undefined) updates.language = body.language;
    if (body.languages !== undefined) updates.languages = body.languages;
    if (body.llm !== undefined) updates.llm_provider = body.llm;
    if (body.voice !== undefined) updates.voice_provider = body.voice;
    if (body.prompt !== undefined) updates.prompt = body.prompt;
    if (body.welcomeMessage !== undefined) updates.welcome_message = body.welcomeMessage;
    if (body.isDynamic !== undefined) updates.is_dynamic = body.isDynamic;
    if (body.isInterruptible !== undefined) updates.is_interruptible = body.isInterruptible;
    if (body.isGeminiNative !== undefined) updates.is_gemini_native = body.isGeminiNative;
    if (body.search !== undefined) updates.is_web_search_enabled = body.search === "On";
    if (body.hasAdvancedExtraction !== undefined) updates.has_advanced_extraction = body.hasAdvancedExtraction;
    if (body.hasAgentPerformance !== undefined) updates.has_agent_performance = body.hasAgentPerformance;
    if (body.callType !== undefined) updates.call_type = body.callType;
    if (body.transferConfig !== undefined) updates.transfer_config = body.transferConfig;
    if (body.endCallConfig !== undefined) updates.end_call_config = body.endCallConfig;
    if (body.backgroundTrackConfig !== undefined) updates.background_track_config = body.backgroundTrackConfig;
    if (body.voicemailConfig !== undefined) updates.voicemail_config = body.voicemailConfig;
    if (body.initialRingingSoundEnabled !== undefined) updates.initial_ringing_sound_enabled = body.initialRingingSoundEnabled;
    if (body.idleConfig !== undefined) updates.idle_config = body.idleConfig;
    if (body.responseConfig !== undefined) updates.response_config = body.responseConfig;

    // Handle extraction config
    const { data: currentAgent } = await supabase.from("voice_agents").select("integrations").eq("id", agentId).single();
    const currentIntegrations = currentAgent?.integrations || {};
    if (body.extractionConfig !== undefined) {
      updates.integrations = {
        ...currentIntegrations,
        extraction_config: body.extractionConfig ?? currentIntegrations.extraction_config ?? [],
      };
    }

    const { data: agentRow, error } = await supabase
      .from("voice_agents")
      .update(updates)
      .eq("id", agentId)
      .select("*")
      .single();

    if (error) {
      console.error(`[PATCH] voice_agents update error:`, error);
      return NextResponse.json({ error: "Failed to update agent" }, { status: 500 });
    }

    // ── 2. Sync with Omnidim ──────────────────────────────────
    if (agentRow?.omnidim_agent_id) {
      try {
        const { getAgent, updateAgent } = await import("@/lib/omnidim/client");
        const omnidimAgent = await getAgent(agentRow.omnidim_agent_id);
        
        // Map frontend keys to the documented nested structure
        const omnidimUpdates: any = {
          name: agentRow.name,
          welcome_message: agentRow.welcome_message || "Hello!",
          is_dynamic: body.isDynamic ?? agentRow.is_dynamic ?? true,
          is_interruptible: body.isInterruptible ?? agentRow.is_interruptible ?? true,
          languages: body.languages || (omnidimAgent as any).languages || [],
          
          // AI Model Config
          model: {
            model: body.customLlmModel || (omnidimAgent as any).model?.model || "gpt-4.1-mini",
            temperature: body.customLlmTemperature ?? (omnidimAgent as any).model?.temperature ?? 0.7,
            streaming: body.customLlmStreaming ?? (omnidimAgent as any).model?.streaming ?? true,
          },
          
          // Transcriber (STT) Config
          transcriber: {
            provider: body.customSttProvider || (omnidimAgent as any).transcriber?.provider || "deepgram_stream",
            model: body.customSttModel || (omnidimAgent as any).transcriber?.model || "nova-3",
            language: body.customSttLanguage || (omnidimAgent as any).transcriber?.language || "en",
            silence_timeout_ms: body.customSttSilenceMs ?? (omnidimAgent as any).transcriber?.silence_timeout_ms ?? 800,
            noise_reduction: body.customSttNoise ?? (omnidimAgent as any).transcriber?.noise_reduction ?? true,
            numerals: body.customSttNumerals ?? (omnidimAgent as any).transcriber?.numerals ?? true,
            smart_format: body.customSttSmartFmt ?? (omnidimAgent as any).transcriber?.smart_format ?? true,
            diarize: body.customSttDiarize ?? (omnidimAgent as any).transcriber?.diarize ?? false,
            interruption: body.isInterruptible ?? agentRow.is_interruptible ?? (omnidimAgent as any).transcriber?.interruption ?? true,
          },
          
          // Voice (TTS) Config
          voice: {
            provider: body.customTtsProvider || (omnidimAgent as any).voice?.provider || "sarvam",
            voice_id: body.customTtsVoiceId || (omnidimAgent as any).voice?.voice_id || "arya",
            speed: body.customTtsSpeed ?? (omnidimAgent as any).voice?.speed ?? 1.0,
            model: body.customTtsModel || (omnidimAgent as any).voice?.model || "bulbul:v2",
          },
        };

        // Add prompt/context to top level (Omnidim uses 'instructions' or 'context')
        if (agentRow.prompt) {
          omnidimUpdates.instructions = agentRow.prompt;
          omnidimUpdates.context = agentRow.prompt;
        }

        // Map conversational flows to context_breakdown
        const flows = body.flows || agentRow.flows; // Assume flows might be in agentRow too
        if (flows && Array.isArray(flows)) {
          omnidimUpdates.context_breakdown = flows
            .filter((f: any) => f.enabled !== false)
            .map((f: any) => ({
              title: f.title,
              body: f.content,
              is_enabled: true
            }));
        } else if ((omnidimAgent as any).context_breakdown) {
          omnidimUpdates.context_breakdown = (omnidimAgent as any).context_breakdown;
        }

        // Handle Web Search
        if (body.search !== undefined) {
          omnidimUpdates.web_search = {
             enabled: body.search === "On",
             provider: "DuckDuckGo"
          };
        }

        // Advanced Configs
        if (agentRow.call_type) omnidimUpdates.call_type = agentRow.call_type;
        
        if (agentRow.transfer_config) {
          omnidimUpdates.transfer = {
            enabled: agentRow.transfer_config.enabled,
            custom_api_transfer: agentRow.transfer_config.customApiTransfer,
            transfer_options: agentRow.transfer_config.transfer_options || []
          };
        }
        
        if (agentRow.end_call_config) {
          omnidimUpdates.end_call = {
            max_call_duration: agentRow.end_call_config.maxDuration,
            enabled: agentRow.end_call_config.enabled,
            condition: agentRow.end_call_config.condition,
            message: agentRow.end_call_config.message,
            message_type: agentRow.end_call_config.messageType
          };
        }
        
        if (agentRow.background_track_config) omnidimUpdates.background_track = agentRow.background_track_config;
        if (agentRow.voicemail_config) omnidimUpdates.voicemail = agentRow.voicemail_config;
        if (agentRow.initial_ringing_sound_enabled !== undefined) {
          omnidimUpdates.initial_ringing_sound_enabled = agentRow.initial_ringing_sound_enabled;
        }

        // New Configurations Sync
        if (agentRow.idle_config) {
          omnidimUpdates.idle = agentRow.idle_config;
        }
        if (agentRow.response_config) {
          omnidimUpdates.response_behavior = {
            filler_phrases: agentRow.response_config.fillerPhrases,
            personality: agentRow.response_config.personality
          };
        }

        // Handle Extractions & Webhook (Post-Call Actions)
        const webhookBaseUrl = process.env.WEBHOOK_BASE_URL || "https://platform.thinklylabs.com";
        const webhookSecret = process.env.OMNIDIM_WEBHOOK_SECRET || "";
        const webhookUrl = `${webhookBaseUrl}/api/webhooks/omnidim${webhookSecret ? `?secret=${webhookSecret}` : ""}`;
        const extractionItems = body.extractionConfig && Array.isArray(body.extractionConfig)
          ? body.extractionConfig
          : (agentRow.integrations?.extraction_config || []);

        const hasExtractionEnabled = body.hasAdvancedExtraction ?? agentRow.has_advanced_extraction ?? false;
        const hasPerformanceEnabled = body.hasAgentPerformance ?? agentRow.has_agent_performance ?? false;

        const variablesToPush = [];
        if (hasExtractionEnabled) {
          variablesToPush.push(...extractionItems.map((f: any) => ({
            key: f.name || f.key,
            prompt: f.description || f.prompt 
          })));
        }
        
        if (hasPerformanceEnabled) {
          variablesToPush.push(
            { key: "agent_tone", prompt: "Rate the agent's tone from 1-10 (Friendly, professional vs rude, robotic)." },
            { key: "script_adherence", prompt: "Rate how well the agent followed the script/guidelines from 1-10." },
            { key: "cross_sell", prompt: "Rate the agent's attempt to cross-sell or offer additional value from 1-10." },
            { key: "faq_accuracy", prompt: "Rate the accuracy of the agent's answers to user questions from 1-10." }
          );
        }

        omnidimUpdates.post_call_actions = {
          webhook: {
            enabled: true,
            url: webhookUrl,
            include: ["summary", "extracted_variables", "fullConversation", "sentiment"],
            extracted_variables: variablesToPush
          }
        };

        // Languages sync
        if (body.languages && Array.isArray(body.languages)) {
          omnidimUpdates.languages = body.languages.map((l: string) => l === "English" ? "English (India)" : l);
        } else if (agentRow.languages && agentRow.languages.length > 0) {
          omnidimUpdates.languages = agentRow.languages.map((l: string) => l === "English" ? "English (India)" : l);
        } else {
          omnidimUpdates.languages = ["English (India)"];
        }

        console.log(`[PATCH] Syncing with Omnidim using official structure:`, JSON.stringify(omnidimUpdates, null, 2));
        await updateAgent(agentRow.omnidim_agent_id, omnidimUpdates);
      } catch (omnidimErr) {
        console.error(`[PATCH] Omnidim Sync Error:`, omnidimErr);
      }
    }

    // ── 3. Update Conversational Flows (Local DB) ──────────────
    if (body.flows && Array.isArray(body.flows)) {
      try {
        await supabase.from("agent_conversational_flows").delete().eq("agent_id", agentId);
        if (body.flows.length > 0) {
          const flowRows = body.flows.map((f: any, idx: number) => ({
            agent_id: agentId,
            title: f.title,
            content: f.content,
            is_enabled: f.enabled !== false,
            sort_order: idx
          }));
          await supabase.from("agent_conversational_flows").insert(flowRows);
        }
      } catch (flowErr) {
        console.error(`[PATCH] Flow update error:`, flowErr);
      }
    }

    // ── 4. Update Custom Config (Local DB) ───────────────────
    const customConfigFields = [
      'customTtsProvider', 'customTtsVoiceId', 'customTtsVoiceName', 'customTtsSpeed', 'customTtsModel',
      'customLlmProvider', 'customLlmModel', 'customLlmTemperature', 'customLlmStreaming',
      'customSttProvider', 'customSttModel', 'customSttLanguage', 'customSttSilenceMs',
      'customSttNoise', 'customSttNumerals', 'customSttSmartFmt', 'customSttDiarize', 'customSttInterruption'
    ];
    
    const hasCustomUpdates = customConfigFields.some(key => body[key] !== undefined);
    if (hasCustomUpdates || body.isGeminiNative !== undefined) {
      const customUpdates: any = { agent_id: agentId, updated_at: new Date().toISOString() };
      if (body.customTtsProvider !== undefined)    customUpdates.custom_tts_provider    = body.customTtsProvider;
      if (body.customTtsVoiceId !== undefined)     customUpdates.custom_tts_voice_id    = body.customTtsVoiceId;
      if (body.customTtsVoiceName !== undefined)   customUpdates.custom_tts_voice_name  = body.customTtsVoiceName;
      if (body.customTtsSpeed !== undefined)       customUpdates.custom_tts_speed       = body.customTtsSpeed;
      if (body.customTtsModel !== undefined)       customUpdates.custom_tts_model       = body.customTtsModel;
      if (body.customLlmProvider !== undefined)    customUpdates.custom_llm_provider    = body.customLlmProvider;
      if (body.customLlmModel !== undefined)       customUpdates.custom_llm_model       = body.customLlmModel;
      if (body.customLlmTemperature !== undefined) customUpdates.custom_llm_temperature = body.customLlmTemperature;
      if (body.customLlmStreaming !== undefined)   customUpdates.custom_llm_streaming   = body.customLlmStreaming;
      if (body.customSttProvider !== undefined)    customUpdates.custom_stt_provider    = body.customSttProvider;
      if (body.customSttModel !== undefined)       customUpdates.custom_stt_model       = body.customSttModel;
      if (body.customSttLanguage !== undefined)    customUpdates.custom_stt_language    = body.customSttLanguage;
      if (body.customSttSilenceMs !== undefined)   customUpdates.custom_stt_silence_ms  = body.customSttSilenceMs;
      if (body.customSttNoise !== undefined)       customUpdates.custom_stt_noise       = body.customSttNoise;
      if (body.customSttNumerals !== undefined)    customUpdates.custom_stt_numerals    = body.customSttNumerals;
      if (body.customSttSmartFmt !== undefined)    customUpdates.custom_stt_smart_fmt   = body.customSttSmartFmt;
      if (body.customSttDiarize !== undefined)     customUpdates.custom_stt_diarize     = body.customSttDiarize;
      if (body.customSttInterruption !== undefined)customUpdates.custom_stt_interruption= body.customSttInterruption;

      const { error: configErr } = await supabase
        .from("voice_agent_custom_config")
        .upsert(customUpdates, { onConflict: "agent_id" });

      if (configErr) {
        console.error(`[PATCH] voice_agent_custom_config error:`, configErr);
        return NextResponse.json({ error: "Failed to update custom configuration" }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true, agent: agentRow });
  } catch (err) {
    console.error(`[PATCH] Fatal runtime error:`, err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { agentId } = await params;

    // 1. Fetch agent to get omnidim_agent_id
    const { data: agent, error: fetchErr } = await supabase
      .from("voice_agents")
      .select("omnidim_agent_id")
      .eq("id", agentId)
      .single();

    if (fetchErr) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    // 2. Delete from Omnidimension if exists
    if (agent?.omnidim_agent_id) {
      try {
        await deleteAgent(agent.omnidim_agent_id);
      } catch (err) {
        console.error(`[api/voice-agents/${agentId}] Omnidim Delete Failed:`, err);
        // We continue anyway to ensure local DB is cleaned up
      }
    }

    // 3. Delete from Supabase
    const { error: deleteErr } = await supabase
      .from("voice_agents")
      .delete()
      .eq("id", agentId);

    if (deleteErr) {
      console.error(`[api/voice-agents/${agentId}] DELETE Error:`, deleteErr);
      return NextResponse.json({ error: "Failed to delete agent" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(`[api/voice-agents/[id]] DELETE Runtime Exception:`, err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
