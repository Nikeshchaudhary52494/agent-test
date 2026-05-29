/**
 * services/analytics/dashboard-summary.ts
 * 
 * Responsible for the main Dashboard Summary cards and Recent Activity feed.
 * Queries live operational data from lead_activities.
 */

import { SupabaseClient } from "@supabase/supabase-js";
import type { AnalyticsResponse, StepStatus } from "@/lib/types";
import { applyAgentMetadataFilter } from "@/lib/account/agent-context";
import { formatRelativeTime } from "@/lib/format/time";

export interface LiveAnalyticsInput {
  supabase: SupabaseClient;
  accountId: string;
  activeAgentIds: string[];
  dateRange: { from: Date; to: Date } | null;
  isGlobalView?: boolean;
  mode?: "live" | "test";
  campaignIds?: string[];
}

export async function getLiveAnalytics(
  input: LiveAnalyticsInput,
): Promise<AnalyticsResponse> {
  const { dateRange, activeAgentIds, isGlobalView } = input;

  if (!isGlobalView && !activeAgentIds.length) {
    return createEmptyResponse(dateRange);
  }

  // If we have multiple agents but they represent the ENTIRE account's agent set,
  // we can skip the metadata filter to allow legacy data (without agent metadata) to show up.

  // 1. Fetch raw data from Supabase
  const {
    callRows,
    activityRows,
    callsMade,
    completedCalls,
    failedCalls,
    leadsCount,
  } = await fetchDashboardData(input);

  // 2. Process and Aggregate
  const totalDurationSeconds = callRows.reduce(
    (sum: number, row: any) => sum + Number(row.duration_seconds ?? 0),
    0,
  );

  return {
    range: {
      from: dateRange?.from.toISOString() ?? "",
      to: dateRange?.to.toISOString() ?? "",
    },
    summary: aggregateCallSummary({
      callsMade,
      completedCalls,
      failedCalls,
      leadsCount,
      totalDurationSeconds,
      interestedCalls: callRows.filter((r: any) => r.outcome === "interested")
        .length,
    }),
    outcomes: aggregateOutcomes(callRows),
    intents: aggregateIntents(callRows),
    performance: aggregatePerformance(callRows),
    daily: aggregateDailySeries(callRows),
    recent_activity: formatRecentActivity(activityRows),
  };
}

/**
 * Parallel data fetching logic
 */
async function fetchDashboardData(input: LiveAnalyticsInput) {
  const { supabase, accountId, activeAgentIds, dateRange, isGlobalView, mode, campaignIds } =
    input;

  // Resolve lead IDs for campaign filtering if needed
  let campaignLeadIds: string[] | null = null;
  if (campaignIds) {
    if (campaignIds.length > 0) {
      const { data: matchedLeads } = await supabase
        .from("campaign_leads")
        .select("lead_id")
        .in("campaign_id", campaignIds);
      campaignLeadIds = (matchedLeads ?? []).map((l: any) => l.lead_id);
    } else {
      // Filter provided but empty = show nothing
      campaignLeadIds = [];
    }
  }

  const makeCountQuery = (status?: string) => {
    let q = supabase
      .from("lead_activities")
      .select("id", { count: "exact", head: true })
      .eq("account_id", accountId)
      .eq("stage", "call");

    if (dateRange) {
      q = q
        .gte("created_at", dateRange.from.toISOString())
        .lt("created_at", dateRange.to.toISOString());
    }

    let q_any = q as any;
    
    // Apply Campaign Filter
    if (campaignLeadIds) {
      if (campaignLeadIds.length === 0) {
        // Impossible filter to return 0
        q_any = q_any.eq("id", "00000000-0000-0000-0000-000000000000");
      } else {
        q_any = q_any.in("lead_id", campaignLeadIds);
      }
    }

    // Apply Mode Filter
    if (mode === "test") {
      q_any = q_any.or("metadata->>is_live_call.neq.true,metadata->>is_live_call.is.null");
    } else if (mode === "live") {
      q_any = q_any.eq("metadata->>is_live_call", "true");
    }

    if (status) q_any = q_any.eq("status", status);
    if (isGlobalView) return q_any;
    return applyAgentMetadataFilter(q_any, activeAgentIds);
  };

  // Aggregate total leads from campaigns
  let campaignsQ = supabase
    .from("campaigns")
    .select("total_leads")
    .eq("account_id", accountId);

  if (activeAgentIds.length) {
    campaignsQ = campaignsQ.in("omnidim_agent_id", activeAgentIds);
  }

  let activityQ = supabase
    .from("lead_activities")
    .select("id,status,started_at,created_at,contacts!inner(full_name,phone)")
    .eq("account_id", accountId)
    .eq("stage", "call")
    .order("created_at", { ascending: false })
    .limit(10);

  if (dateRange) {
    activityQ = activityQ
      .gte("created_at", dateRange.from.toISOString())
      .lt("created_at", dateRange.to.toISOString());
  }

  // Apply Campaign Filter to Recent Activity
  let activityQ_any = activityQ as any;
  if (campaignLeadIds) {
    if (campaignLeadIds.length === 0) {
      activityQ_any = activityQ_any.eq("id", "00000000-0000-0000-0000-000000000000");
    } else {
      activityQ_any = activityQ_any.in("lead_id", campaignLeadIds);
    }
  }

  // Apply Mode Filter to Recent Activity
  if (mode === "test") {
    activityQ_any = activityQ_any.or("metadata->>is_live_call.neq.true,metadata->>is_live_call.is.null");
  } else if (mode === "live") {
    activityQ_any = activityQ_any.eq("metadata->>is_live_call", "true");
  }

  let callDataQ = supabase
    .from("lead_activities")
    .select("id,status,duration_seconds,outcome,started_at,created_at,metadata")
    .eq("account_id", accountId)
    .eq("stage", "call");

  if (dateRange) {
    callDataQ = callDataQ
      .gte("created_at", dateRange.from.toISOString())
      .lt("created_at", dateRange.to.toISOString());
  }

  // Apply Campaign Filter to Call Data
  let callDataQ_any = callDataQ as any;
  if (campaignLeadIds) {
    if (campaignLeadIds.length === 0) {
      callDataQ_any = callDataQ_any.eq("id", "00000000-0000-0000-0000-000000000000");
    } else {
      callDataQ_any = callDataQ_any.in("lead_id", campaignLeadIds);
    }
  }

  // Apply Mode Filter to Call Data
  if (mode === "test") {
    callDataQ_any = callDataQ_any.or("metadata->>is_live_call.neq.true,metadata->>is_live_call.is.null");
  } else if (mode === "live") {
    callDataQ_any = callDataQ_any.eq("metadata->>is_live_call", "true");
  }

  const [
    callsMadeRes,
    completedRes,
    failedRes,
    campaignsRes,
    activityRes,
    callDataRes,
  ] = await Promise.all([
    makeCountQuery(),
    makeCountQuery("completed"),
    makeCountQuery("failed"),
    campaignsQ,
    isGlobalView
      ? activityQ_any
      : applyAgentMetadataFilter(activityQ_any, activeAgentIds),
    isGlobalView
      ? callDataQ_any
      : applyAgentMetadataFilter(callDataQ_any, activeAgentIds),
  ]);

  const error = [
    callsMadeRes,
    completedRes,
    failedRes,
    campaignsRes,
    activityRes,
    callDataRes,
  ].find((r: any) => r.error)?.error;
  if (error) {
    console.error("[getLiveAnalytics] Supabase query failed:", error);
    throw new Error(error.message);
  }

  const totalLeads =
    campaignsRes.data?.reduce(
      (sum: number, c: any) => sum + (c.total_leads || 0),
      0,
    ) ?? 0;

  return {
    callsMade: callsMadeRes.count ?? 0,
    completedCalls: completedRes.count ?? 0,
    failedCalls: failedRes.count ?? 0,
    leadsCount: totalLeads,
    activityRows: activityRes.data ?? [],
    callRows: callDataRes.data ?? []
  };
}

function aggregateCallSummary(data: {
  callsMade: number;
  completedCalls: number;
  failedCalls: number;
  leadsCount: number;
  totalDurationSeconds: number;
  interestedCalls: number;
}) {
  const { callsMade, completedCalls, failedCalls, leadsCount, totalDurationSeconds, interestedCalls } = data;
  return {
    total_leads: Number(leadsCount),
    calls_made: callsMade,
    completed_calls: completedCalls,
    failed_calls: failedCalls,
    needs_retry: failedCalls,
    completion_rate: callsMade ? Number(((completedCalls * 100) / callsMade).toFixed(1)) : 0,
    avg_duration_seconds: callsMade ? Number((totalDurationSeconds / callsMade).toFixed(2)) : 0,
    total_duration_seconds: totalDurationSeconds,
    interested_calls: interestedCalls,
  };
}

function aggregateIntents(rows: any[]) {
  const map = new Map<string, number>();
  map.set("High Intent", 0);
  map.set("Medium Intent", 0);
  map.set("Low Intent", 0);

  for (const row of rows) {
    const intent = row.metadata?.insights?.intent;
    if (intent === "High") map.set("High Intent", (map.get("High Intent") ?? 0) + 1);
    else if (intent === "Medium") map.set("Medium Intent", (map.get("Medium Intent") ?? 0) + 1);
    else if (intent === "Low") map.set("Low Intent", (map.get("Low Intent") ?? 0) + 1);
    else if (row.outcome === "interested") map.set("High Intent", (map.get("High Intent") ?? 0) + 1);
  }
  return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
}

function aggregatePerformance(rows: any[]) {
  const map = new Map<string, { sentiments: number[]; objective: number[]; deviation: number[] }>();
  
  const completed = rows.filter(r => r.status === "completed");
  
  if (!completed.length) {
    return [];
  }

  for (const row of completed) {
    const dateStr = row.started_at ?? row.created_at;
    if (!dateStr) continue;

    const d = new Date(dateStr);
    if (isNaN(d.getTime())) continue;

    const key = d.toISOString().slice(0, 10);
    const existing = map.get(key) ?? { sentiments: [], objective: [], deviation: [] };
    
    // 1. Sentiment Score (Derived from AI insights)
    const s = row.metadata?.insights?.sentiment;
    const sScore = s === "Positive" ? 100 : s === "Neutral" ? 70 : 40;
    existing.sentiments.push(sScore);
    
    // 2. Objective Handling (Derived from call outcome)
    const oScore = row.outcome === "interested" ? 100 : row.outcome === "not_interested" ? 40 : 75;
    existing.objective.push(oScore);
    
    // 3. Script Deviation (Use advanced extraction if available, else fallback)
    // Note: In advanced data, a higher score usually means better adherence, so deviation = 100 - adherence.
    // But here the chart expects a positive performance metric, so we'll use "Script Adherence" as the label internally.
    const adherence = Number(row.metadata?.advanced_extracted_data?.script_adherence ?? 85); 
    existing.deviation.push(adherence);
    
    map.set(key, existing);
  }
  
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, scores]) => ({
      name: day,
      sentiments: Math.round(scores.sentiments.reduce((a, b) => a + b, 0) / scores.sentiments.length),
      objectiveHandling: Math.round(scores.objective.reduce((a, b) => a + b, 0) / scores.objective.length),
      scriptDeviation: Math.round(scores.deviation.reduce((a, b) => a + b, 0) / scores.deviation.length),
    }));
}

function aggregateOutcomes(rows: any[]) {
  const map = new Map<string, number>();
  for (const row of rows) {
    const label = row.outcome === "voicemail" 
      ? "Voicemail" 
      : row.outcome === "no_answer" 
        ? "No Answer" 
        : (row.status === "failed" || row.outcome === "failed" ? "Failed" : "Completed");
    map.set(label, (map.get(label) ?? 0) + 1);
  }
  return Array.from(map.entries()).map(([label, count]) => ({ label: label as any, count }));
}

function aggregateDailySeries(rows: any[]) {
  const map = new Map<string, { total: number; completed: number; failed: number }>();
  for (const row of rows) {
    const key = new Date(row.started_at ?? row.created_at).toISOString().slice(0, 10);
    const existing = map.get(key) ?? { total: 0, completed: 0, failed: 0 };
    existing.total += 1;
    if (row.status === "completed") existing.completed += 1;
    if (row.status === "failed") existing.failed += 1;
    map.set(key, existing);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, value]) => ({
      day,
      total_calls: value.total,
      completed_calls: value.completed,
      failed_calls: value.failed,
    }));
}

function formatRecentActivity(rows: any[]) {
  return rows.map((row) => {
    const startedAt = row.started_at ?? row.created_at;
    const contact = Array.isArray(row.contacts) ? row.contacts[0] : row.contacts;
    return {
      id: String(row.id),
      name: contact?.full_name ?? "Unknown",
      phone: contact?.phone ?? "",
      status: (row.status as StepStatus) ?? "pending",
      last_updated: formatRelativeTime(startedAt),
    };
  });
}

function createEmptyResponse(dateRange: any): AnalyticsResponse {
  return {
    range: { from: dateRange?.from.toISOString() ?? "", to: dateRange?.to.toISOString() ?? "" },
    summary: { 
      total_leads: 0, 
      calls_made: 0, 
      completed_calls: 0, 
      failed_calls: 0, 
      needs_retry: 0, 
      completion_rate: 0, 
      avg_duration_seconds: 0, 
      total_duration_seconds: 0, 
      interested_calls: 0 
    },
    outcomes: [], 
    intents: [],
    performance: [],
    daily: [], 
    recent_activity: [],
  };
}
