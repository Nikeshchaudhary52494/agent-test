import { createClient, SupabaseClient } from "@supabase/supabase-js";

let supabaseAdmin: SupabaseClient | null = null;

type CallLogMetrics = {
  latency?: number;
  think_time?: number;
  pipeline_delay?: number;
};

export function getSupabaseAdmin() {
  if (!supabaseAdmin) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      "";
    if (supabaseUrl && supabaseKey) {
      supabaseAdmin = createClient(supabaseUrl, supabaseKey);
    }
  }
  return supabaseAdmin;
}

export async function logCallTranscription(
  agentId: string,
  sessionId: string,
  participantId: string,
  text: string,
  isUser: boolean,
  metrics?: CallLogMetrics | null,
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    "";

  if (!supabaseUrl || !supabaseKey) {
    console.warn("Supabase credentials missing, skipping database log.");
    return;
  }

  const client = getSupabaseAdmin();

  try {
    const { error } = await client!.from("call_logs").insert({
      agent_id: agentId,
      session_id: sessionId,
      participant_id: participantId,
      transcription_text: text,
      is_user: isUser,
      metrics: metrics ?? null,
      created_at: new Date().toISOString(),
    });
    if (error) console.error("Error logging transcription:", error);
  } catch (e) {
    console.error("Supabase insert failed:", e);
  }
}
