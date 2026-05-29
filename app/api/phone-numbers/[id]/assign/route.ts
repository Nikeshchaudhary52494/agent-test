import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { assignAgentToPhoneNumber } from "@/lib/omnidim/client";
import { getAccountAgentContext } from "@/lib/account/agent-context";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    const { agentId } = await req.json();

    if (!agentId) {
      return NextResponse.json({ error: "Missing agent_id" }, { status: 400 });
    }

    // Resolve the agent and check ownership in one go
    const { data: voiceAgent, error: resolveError } = await supabase
      .from("voice_agents")
      .select("omnidim_agent_id")
      .eq("account_id", accountId)
      .or(`id.eq.${agentId},omnidim_agent_id.eq.${agentId}`)
      .maybeSingle();

    if (resolveError || !voiceAgent?.omnidim_agent_id) {
      console.error("[api/phone-numbers/assign] Resolve error:", resolveError);
      return NextResponse.json({ error: "Unauthorized or invalid agent" }, { status: 403 });
    }

    const result = await assignAgentToPhoneNumber(id, voiceAgent.omnidim_agent_id);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/phone-numbers/assign]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to assign agent" },
      { status: 500 }
    );
  }
}
