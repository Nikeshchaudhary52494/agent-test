import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import type { AgentOption } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);

    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.log("[api/account/agents] Resolving context...");
    const { accountId, agentIds } = await getAccountAgentContext(supabase, user);
    if (!accountId) {
      console.log("[api/account/agents] No account found for user. Returning empty list.");
      return NextResponse.json({ accountId: null, agentIds: [], agents: [] });
    }
    console.log(`[api/account/agents] Context resolved. Account: ${accountId}, Agents: ${agentIds.length}`);
    const nameById = new Map<string, string>();

    // 1. Fetch from voice_agents (primary source of truth for names)
    const { data: voiceAgents } = await supabase
      .from("voice_agents")
      .select("id, omnidim_agent_id, name")
      .eq("account_id", accountId);

    voiceAgents?.forEach(a => {
      if (a.id && a.name) nameById.set(String(a.id), a.name);
      if (a.omnidim_agent_id && a.name) nameById.set(String(a.omnidim_agent_id), a.name);
    });

    // 2. Fetch from leads (fallback)
    const { data: leadRows } = await supabase
      .from("leads")
      .select("agent_id, agent_name")
      .eq("account_id", accountId)
      .not("agent_name", "is", null)
      .order("created_at", { ascending: false })
      .limit(2000);

    for (const row of leadRows ?? []) {
      const rawAgentId = row.agent_id;
      const normalizedAgentId =
        typeof rawAgentId === "string" || typeof rawAgentId === "number"
          ? String(rawAgentId)
          : "";
      const normalizedName =
        typeof row.agent_name === "string" ? row.agent_name.trim() : "";

      if (!normalizedAgentId || !normalizedName) continue;
      if (!agentIds.includes(normalizedAgentId)) continue;
      if (!nameById.has(normalizedAgentId)) {
        nameById.set(normalizedAgentId, normalizedName);
      }
    }

    const { data: campaignRows } = await supabase
      .from("campaigns")
      .select("omnidim_agent_id, omnidim_agent_name")
      .eq("account_id", accountId)
      .not("omnidim_agent_name", "is", null)
      .order("created_at", { ascending: false });

    for (const row of campaignRows ?? []) {
      const normalizedAgentId = String(row.omnidim_agent_id || "");
      const normalizedName = String(row.omnidim_agent_name || "").trim();

      if (!normalizedAgentId || !normalizedName) continue;
      if (!agentIds.includes(normalizedAgentId)) continue;
      if (!nameById.has(normalizedAgentId)) {
        nameById.set(normalizedAgentId, normalizedName);
      }
    }

    const agents: AgentOption[] = agentIds.map((id) => ({
      id,
      name: nameById.get(id) ?? `Agent ${id}`,
    }));
    return NextResponse.json({ accountId, agentIds, agents });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message === "No account found" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
