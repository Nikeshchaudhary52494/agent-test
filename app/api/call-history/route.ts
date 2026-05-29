/**
 * GET /api/call-history
 *
 * Frontend-facing API that reads from Supabase and returns data shaped
 * as LeadJob[] — exactly matching the existing UI contract.
 *
 * Supports query params:
 *   ?search=<string>  — filter by contact name or phone
 *   ?filter=<status>  — filter by overall status
 *   ?page=<number>    — 1-indexed page number
 *   ?pageSize=<number>
 *   ?summary=true     — returns only aggregate counts, no rows
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import {
  formatDuration,
} from "@/lib/omnidim/mapper";
import type {
  LeadJob,
  CallStepDetail,
  StepStatus,
  FilterKey,
  LeadActivityRow,
} from "@/lib/types";
import {
  getAccountAgentContext,
  resolveActiveAgentIds,
} from "@/lib/account/agent-context";
import { parseDateFilterType, resolveDateRange } from "@/lib/date-filter";

const PAGE_SIZE = 10;
const OMNIDIM_BASE_URL = "https://www.omnidim.io";
const CALL_HISTORY_STAGES = ["pre_call", "call"];

function formatBalance(value: number | null | undefined, status?: string): string | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  // Terminal states: show balance even if zero. Ongoing states: hide balance if zero.
  const ongoingStatuses = ["ongoing", "in_progress", "calling", "queued", "pending"];
  if (value === 0 && ongoingStatuses.includes(status || "")) return undefined;
  return `₹${value.toFixed(2)}`;
}

function normalizeRecordingUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) return `${OMNIDIM_BASE_URL}${trimmed}`;
  return trimmed;
}

export async function GET(req: NextRequest) {
  try {
    // ── Auth ────────────────────────────────────────────────
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId, agentIds } = await getAccountAgentContext(supabase, user);

    // ── Query params ────────────────────────────────────────
    const url       = req.nextUrl;
    const search    = url.searchParams.get("search")?.trim() ?? "";
    const filter    = (url.searchParams.get("filter") ?? "All") as FilterKey;
    const page      = Math.max(1, Number(url.searchParams.get("page") ?? 1));
    const pageSize  = Math.max(1, Number(url.searchParams.get("pageSize") ?? PAGE_SIZE));
    const summary   = url.searchParams.get("summary") === "true";
    const requestedAgentId = url.searchParams.get("agent_id");
    const activeAgentIds = resolveActiveAgentIds(agentIds, requestedAgentId);
    const filterType = parseDateFilterType(url.searchParams.get("filter_type"));
    const startDate = url.searchParams.get("start_date");
    const endDate = url.searchParams.get("end_date");
    const mode = url.searchParams.get("mode"); // 'live' or 'test'
    const campaignId = url.searchParams.get("campaign_id");
    const sortOrder = (url.searchParams.get("sort_order") || "desc") as "asc" | "desc";
    const outcome = url.searchParams.get("outcome"); // e.g., 'interested', 'not_interested'

    const dateRange = resolveDateRange({ filterType, startDate, endDate });

    if (!activeAgentIds.length) {
      if (summary) {
        return NextResponse.json({
          total: 0,
          queued: 0,
          completed: 0,
          needsRetry: 0,
          noAnswer: 0,
        });
      }
      return NextResponse.json({
        data: [],
        totalCount: 0,
        totalPages: 1,
        page,
      });
    }

    // Fetch agent configs for mapping extraction flags
    const { data: agentsList } = await supabase
      .from("voice_agents")
      .select("id, omnidim_agent_id, name, omnidim_agent_name, has_advanced_extraction, has_agent_performance")
      .eq("account_id", accountId);

    const agentConfigsMap = new Map();
    agentsList?.forEach(a => {
      if (a.id) agentConfigsMap.set(String(a.id), a);
      if (a.omnidim_agent_id) agentConfigsMap.set(String(a.omnidim_agent_id), a);
    });

    // ── Base query: Call activities ─────────────────────────
    // We query lead_activities directly to get a raw call log (1 row = 1 call)
    let query = supabase
      .from("lead_activities")
      .select(`
        *,
        leads!inner (
          id,
          agent_name,
          notes,
          campaign_leads (
            variables,
            campaigns (
              campaign_type
            )
          ),
          contacts!inner (
            id,
            full_name,
            phone,
            sources
          )
        )
      `, { count: "exact" })
      .in("stage", CALL_HISTORY_STAGES)
      .eq("account_id", accountId)
      .order("created_at", { ascending: sortOrder === "asc" });
    // Apply Date Range
    if (dateRange) {
      query = query
        .gte("started_at", dateRange.from.toISOString())
        .lt("started_at", dateRange.to.toISOString());
    }

    if (mode === "test") {
      query = query.or("metadata->>is_live_call.is.null,metadata->>is_live_call.eq.false");
    } else if (mode === "live") {
      query = query.eq("metadata->>is_live_call", "true");
    }
    
    // Support filtering by campaign_id
    if (campaignId) {
      // 1. Force live mode for campaigns
      query = query.eq("metadata->>is_live_call", "true");

      // 2. Filter by activity_id referenced in campaign_leads for this campaign.
      // This is the most reliable way to link an activity to a specific campaign.
      const { data: campaignLeads } = await supabase
        .from("campaign_leads")
        .select("activity_id")
        .eq("campaign_id", campaignId)
        .not("activity_id", "is", null);
      
      const activityIds = (campaignLeads ?? []).map(cl => cl.activity_id);
      
      if (activityIds.length === 0) {
        if (summary) return NextResponse.json({ total: 0, queued: 0, completed: 0, needsRetry: 0, noAnswer: 0 });
        return NextResponse.json({ data: [], totalCount: 0, totalPages: 1, page, pageSize });
      }

      query = query.in("id", activityIds);
    }

    // Instead of applyAgentMetadataFilter (which fails because omnidim_agent_id is missing on lead_activities),
    // we fetch campaign_leads that belong to the allowed agents.
    if (requestedAgentId && requestedAgentId !== "all") {
      const { data: matchedCampaigns } = await supabase
        .from("campaigns")
        .select("id")
        .eq("account_id", accountId)
        .in("omnidim_agent_id", activeAgentIds);
        
      const matchedCampaignIds = (matchedCampaigns ?? []).map((c) => c.id);
      
      const { data: matchedCampaignLeads } = await supabase
        .from("campaign_leads")
        .select("lead_id")
        .in("campaign_id", matchedCampaignIds);
        
      const validLeadIds = (matchedCampaignLeads ?? []).map((l) => l.lead_id);
      
      // We combine campaign-based filtering with direct metadata-based filtering
      // to capture both bulk calls and individual test/simulator calls.
      const agentFilterParts = [
        `metadata->>omnidim_agent_id.in.(${activeAgentIds.map(id => `"${id}"`).join(",")})`,
        `metadata->>internal_agent_id.in.(${activeAgentIds.map(id => `"${id}"`).join(",")})`
      ];

      if (validLeadIds.length > 0) {
        agentFilterParts.push(`lead_id.in.(${validLeadIds.map(id => `"${id}"`).join(",")})`);
      }

      query = query.or(agentFilterParts.join(","));
    }

    // ── Apply Search Filter ────────────────────────────────
    // PostgREST does NOT support filtering on double-nested relations (leads.contacts.*)
    // directly via .or()/.ilike(). Instead, we resolve matching lead IDs from contacts first.
    if (search) {
      const { data: matchingLeads } = await supabase
        .from("leads")
        .select("id, contacts!inner(id)")
        .eq("account_id", accountId)
        .or(`full_name.ilike.%${search}%,phone.ilike.%${search}%`, { foreignTable: "contacts" });

      const matchingLeadIds = (matchingLeads ?? []).map((l) => l.id) as string[];

      if (matchingLeadIds.length === 0) {
        // No contacts match — short-circuit with an impossible filter
        if (summary) {
          return NextResponse.json({ total: 0, queued: 0, completed: 0, needsRetry: 0, noAnswer: 0 });
        }
        return NextResponse.json({ data: [], totalCount: 0, totalPages: 1, page, pageSize });
      }

      query = query.in("lead_id", matchingLeadIds);
    }

    // ── Apply Status Filter ────────────────────────────────
    if (filter !== "All") {
      // Map UI pill values → DB status values
      const dbStatus =
        filter === "pending" ? "pending" :
        filter === "calling" ? "calling" :
        filter === "completed" ? "completed" :
        filter === "failed" ? "failed" :
        filter === "queued" ? "queued" :
        filter === "needs_retry" ? "needs_retry" :
        filter === "retry_scheduled" ? "retry_scheduled" :
        filter === "no_answer" ? "no_answer" : null;
      if (dbStatus) query = query.eq("status", dbStatus);
    }

    // ── Apply Outcome Filter ────────────────────────────────
    if (outcome && outcome !== "all") {
      query = query.eq("outcome", outcome);
    }

    const rangeFrom = (page - 1) * pageSize;
    const rangeTo   = rangeFrom + pageSize - 1;

    console.log(
      `[api/call-history] request account=${accountId} summary=${summary} filter_type=${filterType} ` +
      `start=${startDate ?? "(none)"} end=${endDate ?? "(none)"} ` +
      `from=${dateRange?.from.toISOString() ?? "(none)"} to=${dateRange?.to.toISOString() ?? "(none)"} ` +
      `page=${page} pageSize=${pageSize} offset=${rangeFrom} limit=${pageSize} ` +
      `search="${search}" filter="${filter}" agents=${activeAgentIds.join(",") || "(none)"}`
    );
    
    const { data: activityRows, error: dbError, count } = await query.range(rangeFrom, rangeTo);

    console.log(
      `[api/call-history] response totalCount=${count ?? 0} returnedRows=${activityRows?.length ?? 0} ` +
      `page=${page} pageSize=${pageSize} offset=${rangeFrom} limit=${pageSize}`
    );

    if (dbError) {
      console.error("[api/call-history] DB Error:", dbError);
      return NextResponse.json({ error: dbError.message }, { status: 500 });
    }

    // ── Map DB rows → LeadJob shape ─────────────────────────
    const allJobs: LeadJob[] = ((activityRows ?? []) as LeadActivityRow[]).map((act) => {
      const lead = act.leads;
      const contact = lead.contacts;
      const meta = (act.metadata ?? {}) as Record<string, unknown>;
      const internalRecordingUrl = normalizeRecordingUrl(
        typeof meta.internal_recording_url === "string" ? meta.internal_recording_url : undefined
      );
      const rowRecordingUrl = normalizeRecordingUrl(act.recording_url);
      const transcriptInteractions = Array.isArray(meta.interactions)
        ? (meta.interactions as unknown[])
        : undefined;
      const callCost =
        typeof meta.call_cost === "number"
          ? meta.call_cost
          : typeof meta.call_cost === "string"
            ? Number(meta.call_cost)
            : undefined;

      const callStep: CallStepDetail = {
        status: (act.status || "pending") as StepStatus,
        timestamp: (act.started_at || act.created_at)
          ? new Date(act.started_at || act.created_at).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
              month: "short", day: "numeric",
              hour: "2-digit", minute: "2-digit",
            })
          : undefined,
        duration: act.duration_seconds
          ? formatDuration(act.duration_seconds)
          : undefined,
        balanceUsed: formatBalance(act.amount_deducted, act.status ?? undefined),
        outcome: (act.outcome as CallStepDetail["outcome"]) ?? undefined,
        transcript: act.transcript || undefined,
        recordingUrl: rowRecordingUrl ?? internalRecordingUrl,
        transcriptInteractions,
        error: act.error || undefined,
        hangup_source: (meta.hangup_source as string) || undefined,
        low_interaction: (meta.low_interaction as boolean) ?? undefined,
        insights: (meta.insights as any) ?? undefined,
        next_steps: Array.isArray(meta.next_steps) ? (meta.next_steps as string[]) : undefined,
        hasExtractionConfig: !!(meta.omnidim_agent_id || meta.internal_agent_id),
        hasAdvancedExtraction: (function() {
          const aid = meta.internal_agent_id || meta.omnidim_agent_id;
          if (!aid) return false;
          return agentConfigsMap.get(String(aid))?.has_advanced_extraction ?? true;
        })(),
        hasAgentPerformance: (function() {
          const aid = meta.internal_agent_id || meta.omnidim_agent_id;
          if (!aid) return true;
          return agentConfigsMap.get(String(aid))?.has_agent_performance ?? true;
        })(),
      };

      const storeName = typeof lead.campaign_leads?.[0]?.variables?.store_name === "string" 
        ? lead.campaign_leads[0].variables.store_name 
        : undefined;

      return {
        id:          String(act.id), // Activity ID is the unique row ID
        name:        contact?.full_name ?? "Unknown",
        phone:       contact?.phone ?? "",
        storeName:   storeName,
        source: (function() {
          if (typeof meta.is_live_call !== "undefined") {
            if (meta.is_live_call === false) return "TEST";
            return String(meta.source || "API").toUpperCase();
          }
          return "API"; // Default fallback
        })(),
        agentId: typeof meta.omnidim_agent_id !== "undefined" ? String(meta.omnidim_agent_id) : undefined,
        agentLabel: (function() {
          const aid = meta.internal_agent_id || meta.omnidim_agent_id;
          const config = agentConfigsMap.get(String(aid));
          
          const name = lead?.agent_name || (meta.agent_name as string) || config?.name || config?.omnidim_agent_name;
          if (name && name !== "Omnidim Agent") return name;
          return name || "—";
        })(),
        lastUpdated: formatRelativeTime(new Date(act.created_at)),
        call:     callStep,
        crm:      { status: "skipped" }, // Simplified for raw logs
        whatsapp: { status: "skipped" },
        email:    { status: "skipped" },
        rawMetadata: {
          leadId:            lead.id,
          activityId:        act.id,
          omnidim_call_id:   act.omnidim_call_id ?? meta.omnidim_call_id,
          summary:           meta.summary,
          call_cost:         callCost,
          sentiment:         meta.sentiment,
          extracted_info:    meta.extracted_info,
          extracted_fields:  meta.extracted_fields,
          advanced_extracted_data: meta.advanced_extracted_data,
          internal_recording_url: internalRecordingUrl,
          recording_url:     rowRecordingUrl,
          notes:             lead.notes,
          insights:          meta.insights ?? null,
          omnidim_extracted_variables: meta.omnidim_extracted_variables,
          hangup_source:     meta.hangup_source ?? null,
          low_interaction:   meta.low_interaction ?? false,
        },
      } satisfies LeadJob;
    });

    // ── Summary-only mode ──────────────────────────────────────
    if (summary) {
      // Resolve matching lead IDs from search (same two-step approach as the main query)
      let summaryLeadIds: string[] | null = null;
      if (search) {
        const { data: matchingLeads } = await supabase
          .from("leads")
          .select("id, contacts!inner(id)")
          .eq("account_id", accountId)
          .or(`full_name.ilike.%${search}%,phone.ilike.%${search}%`, { foreignTable: "contacts" });

        summaryLeadIds = (matchingLeads ?? []).map((l) => l.id) as string[];
        if (summaryLeadIds.length === 0) {
          return NextResponse.json({ total: 0, queued: 0, completed: 0, needsRetry: 0, noAnswer: 0 });
        }
      }

      // Helper: build a count query scoped to a specific call status (or all)
      const makeSummaryCount = async (statusFilter?: string) => {
        let q = supabase
          .from("lead_activities")
          .select("id", { count: "exact", head: true })
          .in("stage", CALL_HISTORY_STAGES)
          .eq("account_id", accountId);

        if (dateRange) {
          q = q
            .gte("started_at", dateRange.from.toISOString())
            .lt("started_at", dateRange.to.toISOString()) as typeof q;
        }

        // Apply search via pre-resolved lead IDs
        if (summaryLeadIds) {
          q = q.in("lead_id", summaryLeadIds) as typeof q;
        }

        // Status filtering
        if (statusFilter) {
          if (filter !== "All" && filter !== statusFilter) {
            return 0;
          }
          q = q.eq("status", statusFilter) as typeof q;
        } else if (filter !== "All") {
          const dbStatus = filter;
          q = q.eq("status", dbStatus) as typeof q;
        }

        if (mode === "test") {
          q = q.or("metadata->>is_live_call.is.null,metadata->>is_live_call.eq.false") as typeof q;
        } else if (mode === "live") {
          q = q.eq("metadata->>is_live_call", "true") as typeof q;
        }

        // Apply campaign filter for summary
        if (campaignId) {
          q = q.eq("metadata->>is_live_call", "true") as typeof q;
          
          const { data: campaignLeads } = await supabase
            .from("campaign_leads")
            .select("activity_id")
            .eq("campaign_id", campaignId)
            .not("activity_id", "is", null);
          
          const activityIds = (campaignLeads ?? []).map(cl => cl.activity_id);
          if (activityIds.length === 0) return 0;
          q = q.in("id", activityIds) as typeof q;
        }

        // Apply Agent Filter for summary
        if (requestedAgentId && requestedAgentId !== "all") {
          // We can reuse the validLeadIds logic from above, but for summary we just re-query
          const { data: matchedCampaigns } = await supabase
            .from("campaigns")
            .select("id")
            .eq("account_id", accountId)
            .in("omnidim_agent_id", activeAgentIds);
          const matchedCampaignIds = (matchedCampaigns ?? []).map((c) => c.id);
          const { data: matchedCampaignLeads } = await supabase
            .from("campaign_leads")
            .select("lead_id")
            .in("campaign_id", matchedCampaignIds);
          const validLeadIds = (matchedCampaignLeads ?? []).map((l) => l.lead_id);
          
          const agentFilterParts = [
            `metadata->>omnidim_agent_id.in.(${activeAgentIds.map(id => `"${id}"`).join(",")})`,
            `metadata->>internal_agent_id.in.(${activeAgentIds.map(id => `"${id}"`).join(",")})`
          ];

          if (validLeadIds.length > 0) {
            agentFilterParts.push(`lead_id.in.(${validLeadIds.map(id => `"${id}"`).join(",")})`);
          }

          q = q.or(agentFilterParts.join(",")) as typeof q;
        }

        // Apply Outcome Filter for summary
        if (outcome && outcome !== "all") {
          q = q.eq("outcome", outcome) as typeof q;
        }

        const { count: cnt, error } = await q;
        if (error) {
          console.error("[api/call-history] summary count error", statusFilter, error);
          return 0;
        }
        return cnt ?? 0;
      };

      const [total, queued, completed, needsRetry, noAnswer] = await Promise.all([
        makeSummaryCount(),
        makeSummaryCount("queued"),
        makeSummaryCount("completed"),
        makeSummaryCount("needs_retry"),
        makeSummaryCount("no_answer"),
      ]);

      console.log(
        `[api/call-history] summary total=${total} queued=${queued} completed=${completed} needsRetry=${needsRetry} noAnswer=${noAnswer} ` +
        `filter="${filter}" search="${search}" filter_type=${filterType}`
      );

      return NextResponse.json({ total, queued, completed, needsRetry, noAnswer });
    }

    const totalCount = count ?? 0;
    const totalPages = Math.ceil(totalCount / pageSize);

    return NextResponse.json({
      data:       allJobs,
      totalCount,
      totalPages: Math.max(1, totalPages),
      page,
      pageSize,
    });
  } catch (err) {
    console.error("[api/call-history]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    const status =
      message === "Invalid agent_id for account" || message === "No account found" ? 400 : 500;
    return NextResponse.json({ error: message, detail: String(err) }, { status });
  }
}

// ── Helpers ─────────────────────────────────────────────────

function formatRelativeTime(date: Date): string {
  const diff  = Date.now() - date.getTime();
  const mins  = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  if (mins < 1)   return "just now";
  if (mins < 60)  return `${mins} min ago`;
  if (hours < 24) return `${hours} hr ago`;
  return `${days} day${days > 1 ? "s" : ""} ago`;
}
