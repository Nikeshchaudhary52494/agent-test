import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> },
) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { agentId } = await params;
    const { accountId } = await getAccountAgentContext(supabase, user);

    // Verify agent belongs to this account first to maintain multitenancy safety
    const { data: agentData, error: authError } = await supabase
      .from("voice_agents")
      .select("id")
      .eq("id", agentId)
      .eq("account_id", accountId)
      .single();

    if (authError || !agentData) {
      console.error(
        "[api/call-logs] Access denied or omitted link:",
        authError,
      );
      return NextResponse.json(
        { error: "Agent not found or unauthorized" },
        { status: 404 },
      );
    }

    // Agent belongs to user. Fetch its call logs
    const { data: logRows, error: logError } = await supabase
      .from("call_logs")
      .select(
        "id, session_id, participant_id, transcription_text, is_user, created_at, metrics",
      )
      .eq("agent_id", agentId)
      .order("created_at", { ascending: true }); // chronological

    if (logError) {
      console.error("[api/call-logs] Query failed:", logError);
      return NextResponse.json(
        { error: "Failed to load logs" },
        { status: 500 },
      );
    }

    // Group logs tightly around their respective uniquely hashed session_id's
    const sessionsMap = new Map<
      string,
      {
        sessionId: string;
        participantId: string;
        date: string;
        transcripts: Array<{
          id: string;
          text: string;
          isUser: boolean;
          timestamp: string;
          metrics?: any;
        }>;
      }
    >();

    for (const log of logRows || []) {
      if (!sessionsMap.has(log.session_id)) {
        sessionsMap.set(log.session_id, {
          sessionId: log.session_id,
          participantId: log.participant_id,
          date: log.created_at, // Used chronologically as the start date
          transcripts: [],
        });
      }

      sessionsMap.get(log.session_id)!.transcripts.push({
        id: log.id,
        text: log.transcription_text,
        isUser: log.is_user,
        timestamp: log.created_at,
        metrics: log.metrics,
      });
    }

    // Flatten logic grouping the chronological hash table maps to descending array
    const sortedLogSessions = Array.from(sessionsMap.values()).sort((a, b) => {
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    return NextResponse.json({ logs: sortedLogSessions });
  } catch (err) {
    console.error("[api/call-logs] System logic error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> },
) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { agentId } = await params;
    const { accountId } = await getAccountAgentContext(supabase, user);

    const { data: agentData, error: authError } = await supabase
      .from("voice_agents")
      .select("id")
      .eq("id", agentId)
      .eq("account_id", accountId)
      .single();

    if (authError || !agentData) {
      console.error("[api/call-logs] Access denied on POST:", authError);
      return NextResponse.json(
        { error: "Agent not found or unauthorized" },
        { status: 404 },
      );
    }

    const body = await req.json().catch(() => ({}));
    const text =
      typeof body?.text === "string" && body.text.trim()
        ? body.text.trim()
        : "Agent deployed from dashboard";

    const sessionId = Number(Date.now());

    const { data: inserted, error: insertError } = await supabase
      .from("call_logs")
      .insert({
        agent_id: agentId,
        session_id: body.session_id || sessionId,
        participant_id: body.participant_id || "system",
        transcription_text: text,
        is_user: body.is_user ?? false,
        metrics: body.metrics,
      })
      .select(
        "id, session_id, participant_id, transcription_text, is_user, created_at, metrics",
      )
      .single();

    if (insertError) {
      console.error("[api/call-logs] POST insert failed:", insertError);
      return NextResponse.json(
        { error: "Failed to save call log" },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true, log: inserted });
  } catch (err) {
    console.error("[api/call-logs] POST system logic error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
