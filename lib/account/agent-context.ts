import type { SupabaseClient, User } from "@supabase/supabase-js";

export type AccountAgentContext = {
  accountId: string | null;
  agentIds: string[];
};

function normalizeAgentIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const normalized = value
    .map((id) => String(id).trim())
    .filter(Boolean);
  return Array.from(new Set(normalized));
}

export async function getAccountAgentContext(
  supabase: SupabaseClient,
  user: User
): Promise<AccountAgentContext> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("account_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile?.account_id) {
    console.warn(`[agent-context] No account found for user ${user.id}`);
    return {
      accountId: null,
      agentIds: [],
    };
  }

  const accountId = String(profile.account_id);
  const { data: agents, error: agentsError } = await supabase
    .from("voice_agents")
    .select("id")
    .eq("account_id", accountId);

  if (agentsError) {
    console.error(`[agent-context] Error fetching agents for account ${accountId}:`, agentsError);
    return {
      accountId,
      agentIds: [],
    };
  }

  const agentIds = (agents || []).map((a) => String(a.id));

  return {
    accountId,
    agentIds,
  };
}

export function resolveActiveAgentIds(
  accountAgentIds: string[],
  requestedAgentId: string | null
) {
  if (!requestedAgentId || requestedAgentId === "all") {
    return accountAgentIds;
  }

  const normalized = requestedAgentId.trim();
  if (!normalized) {
    return accountAgentIds;
  }

  if (!accountAgentIds.includes(normalized)) {
    throw new Error("Invalid agent_id for account");
  }

  return [normalized];
}

type FilterableQuery = {
  filter: (column: string, operator: string, value: string) => unknown;
};

export function applyAgentMetadataFilter<T extends FilterableQuery>(
  query: T,
  agentIds: string[]
): T {
  if (!agentIds.length) return query;

  const escaped = agentIds
    .map((id) => `"${id.replace(/"/g, '\\"')}"`)
    .join(",");
  return query.filter("metadata->>internal_agent_id", "in", `(${escaped})`) as T;
}
