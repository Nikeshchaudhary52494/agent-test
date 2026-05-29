import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import type { AnalyticsResponse, StepStatus } from "@/lib/types";
import {
  applyAgentMetadataFilter,
  getAccountAgentContext,
  resolveActiveAgentIds,
} from "@/lib/account/agent-context";
import { parseDateFilterType, resolveDateRange } from "@/lib/date-filter";
import { getLiveAnalytics } from "@/services/analytics/dashboard-summary";


export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);

    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const filterType = parseDateFilterType(
      req.nextUrl.searchParams.get("filter_type") ?? "ALL_TIME"
    );
    const startDate = req.nextUrl.searchParams.get("start_date");
    const endDate = req.nextUrl.searchParams.get("end_date");
    
    const dateRange = resolveDateRange({ filterType, startDate, endDate });
    console.log(
      `[api/analytics] filter_type=${filterType} start=${startDate} end=${endDate}`,
      dateRange
        ? `from=${dateRange.from.toISOString()} to=${dateRange.to.toISOString()}`
        : "(no date filter)"
    );
    const { accountId, agentIds } = await getAccountAgentContext(supabase, user);
    if (!accountId) {
      return NextResponse.json({ error: "No account found" }, { status: 404 });
    }

    const requestedAgentId = req.nextUrl.searchParams.get("agent_id");
    const requestedAgentIds = req.nextUrl.searchParams.get("agent_ids")?.split(",").filter(Boolean) || null;
    
    // Resolve which IDs to actually use
    let activeAgentIds: string[] = [];
    if (requestedAgentId === "all" || (!requestedAgentId && !requestedAgentIds)) {
      activeAgentIds = agentIds;
    } else if (requestedAgentId) {
      activeAgentIds = resolveActiveAgentIds(agentIds, requestedAgentId);
    } else if (requestedAgentIds) {
      // Ensure all requested IDs belong to the account
      activeAgentIds = requestedAgentIds.filter(id => agentIds.includes(id));
    }

    const requestedCampaignIds = req.nextUrl.searchParams.get("campaign_ids")?.split(",").filter(Boolean) || null;
    const mode = (req.nextUrl.searchParams.get("mode") as "live" | "test") || "live";

    // A view is global if "all" is explicitly requested, no filters are provided at all, 
    // or if the filtered set represents the entire account's agent list.
    // If a filter is provided but empty (e.g. campaign_ids=""), it's NOT global.
    const isGlobalView = 
      requestedAgentId === "all" || 
      (!requestedAgentId && requestedAgentIds === null && requestedCampaignIds === null) || 
      (activeAgentIds.length > 0 && activeAgentIds.length === agentIds.length);

    const analytics = await getLiveAnalytics({
      supabase,
      accountId,
      activeAgentIds,
      dateRange,
      isGlobalView,
      mode,
      campaignIds: requestedCampaignIds || undefined,
    });

    return NextResponse.json(analytics);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status =
      message === "Invalid agent_id for account" || message === "No account found" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
