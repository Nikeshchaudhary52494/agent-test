/**
 * POST /api/omnidim/sync
 *
 * Server-side route — fetches call logs from Omnidimension and upserts them
 * into Supabase (contacts → leads → lead_activities).
 *
 * The API key is never exposed to the browser.
 * Idempotent: uses omnidim_call_id stored in lead_activities.metadata as the unique key.
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { fetchAgentCallLogs, fetchAgents } from "@/lib/omnidim/client";
import {
  resolvePhone,
  resolveContactName,
  resolveAgentName,
  resolveCallId,
  resolveStatus,
  resolveStartTime,
  resolveEndTime,
  resolveDuration,
  resolveTranscript,
  resolveSummary,
  mapToLeadStatus,
  mapToActivityStatus,
} from "@/lib/omnidim/mapper";
import type { OmnidimCallLog } from "@/lib/omnidim/types";
import { getAccountAgentContext } from "@/lib/account/agent-context";

const OMNIDIM_BASE_URL = "https://www.omnidim.io";

function resolvePlayableRecordingUrl(call: OmnidimCallLog): string | undefined {
  const internal =
    typeof call.internal_recording_url === "string" && call.internal_recording_url.trim()
      ? call.internal_recording_url.trim()
      : undefined;
  if (internal) return internal;

  const external =
    typeof call.recording_url === "string" && call.recording_url.trim()
      ? call.recording_url.trim()
      : undefined;
  if (!external) return undefined;

  if (/^https?:\/\//i.test(external)) return external;
  if (external.startsWith("/")) return `${OMNIDIM_BASE_URL}${external}`;
  return external;
}

export async function POST(req: NextRequest) {
  try {
    // ── 1. Verify the calling user is authenticated ─────────
    const { user, supabase } = await resolveUser(req);

    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // ── 2. Resolve account + linked agents ───────────────────
    const { accountId, agentIds } = await getAccountAgentContext(supabase, user);
    if (!agentIds.length) {
      return NextResponse.json({
        synced: 0,
        skipped: 0,
        total: 0,
        message: "No agent_ids configured on account.",
      });
    }

    // ── 3. Fetch Agents (Source of Truth) & Call Logs ────────
    // Fetch global agents to enforce strict name mapping
    const globalAgents = await fetchAgents();
    const agentNameMap = new Map<string, string>();
    for (const agent of globalAgents) {
      if (agent.id) agentNameMap.set(String(agent.id), agent.name || "Unknown");
    }

    const logsByAgent = await Promise.all(
      agentIds.map(async (agentId) => {
        console.log(`[omnidim/sync] Fetching logs for agent: ${agentId}...`);
        const logs = await fetchAgentCallLogs(agentId);
        return logs.map((call) => ({ ...call, _source_agent_id: agentId }));
      })
    );
    const mergedCallLogs = logsByAgent.flat();
    console.log(`[omnidim/sync] API returned ${mergedCallLogs.length} total call logs.`);

    const dedupedByCallId = new Map<string, OmnidimCallLog & { _source_agent_id?: string }>();
    for (const call of mergedCallLogs) {
      const callId = resolveCallId(call);
      dedupedByCallId.set(callId, call);
    }
    const callLogs = Array.from(dedupedByCallId.values());

    if (!callLogs.length) {
      return NextResponse.json({ synced: 0, message: "No call logs found." });
    }

    // Inspect the first log for debugging
    console.log("[omnidim/sync] First log sample:", JSON.stringify(callLogs[0], null, 2));

    // ── 4. Upsert each call log into Supabase ────────────────
    let synced = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const call of callLogs) {
      try {
        const callId        = resolveCallId(call);
        const sourceAgentId =
          typeof call.agent_id !== "undefined" ? String(call.agent_id) : call._source_agent_id;
        const phone         = resolvePhone(call);
        const isSyntheticPhone = phone.startsWith("omnidim_");
        const contactName   = resolveContactName(call);
        console.log(`[omnidim/sync] Processing Call ID: ${callId}, Phone: ${isSyntheticPhone ? "(no phone - synthetic)" : phone}, Name: ${contactName}`);
        
        // Strict Agent Name Resolution from Global Source of Truth
        const fallbackAgentName = resolveAgentName(call);
        const agentName = sourceAgentId && agentNameMap.has(sourceAgentId) 
          ? agentNameMap.get(sourceAgentId) 
          : fallbackAgentName || "Unknown";

        const omnidimStatus = resolveStatus(call);
        const leadStatus    = mapToLeadStatus(omnidimStatus);
        const actStatus     = mapToActivityStatus(omnidimStatus);
        const duration      = resolveDuration(call);
        const transcript    = resolveTranscript(call);
        const summary       = resolveSummary(call);
        const startedAt     = resolveStartTime(call);
        const endedAt       = resolveEndTime(call);
        const playableRecordingUrl = resolvePlayableRecordingUrl(call);
        const callCost =
          typeof call.call_cost === "number" && Number.isFinite(call.call_cost)
            ? Number(call.call_cost)
            : null;
        // Note: phone is always set — resolvePhone falls back to a synthetic key for calls
        // without a real phone number, so we never skip a call just because to_number is empty.

        // ── 4a. Upsert contact ─────────────────────────────
        const { data: contact, error: contactErr } = await supabase
          .from("contacts")
          .upsert(
            {
              account_id: accountId,
              full_name: contactName,
              phone,
              sources: ["api"],
              metadata: { omnidim_agent_id: sourceAgentId ?? null },
            },
            {
              onConflict: "account_id,phone",
              ignoreDuplicates: false,
            }
          )
          .select("id")
          .single();

        if (contactErr || !contact) {
          errors.push(`Contact upsert failed for call ${callId}: ${contactErr?.message}`);
          continue;
        }

        // ── 4b. Upsert lead ────────────────────────────────
        const { data: lead, error: leadErr } = await supabase
          .from("leads")
          .upsert(
            {
              account_id: accountId,
              contact_id: contact.id,
              status: leadStatus,
              agent_id: sourceAgentId ?? null,
              agent_name: agentName,
              notes: summary || null,
              metadata: { omnidim_agent_id: sourceAgentId ?? null },
            },
            {
              onConflict: "account_id,contact_id",
              ignoreDuplicates: false,
            }
          )
          .select("id")
          .single();

        if (leadErr || !lead) {
          errors.push(`Lead upsert failed for call ${callId}: ${leadErr?.message}`);
          continue;
        }

        // ── 4c. Check if this call activity already exists ─
        const { data: existing } = await supabase
          .from("lead_activities")
          .select("id")
          .eq("account_id", accountId)
          .eq("lead_id", lead.id)
          .filter("metadata->>omnidim_call_id", "eq", callId)
          .maybeSingle();

        if (existing) {
          // Already synced — update transcript/summary if they've been enriched
          await supabase
            .from("lead_activities")
            .update({
              transcript:  transcript || undefined,
              status:      actStatus,
              recording_url: playableRecordingUrl ?? undefined,
              metadata: {
                omnidim_call_id: callId,
                summary,
                omnidim_agent_id: sourceAgentId ?? null,
                call_cost: callCost,
                sentiment: call.sentiment ?? call.call_sentiment ?? null,
                extracted_info: call.extracted_info ?? {},
                recording_url:  call.recording_url ?? null,
                internal_recording_url: call.internal_recording_url ?? null,
              },
            })
            .eq("id", existing.id);

          console.log(`[omnidim/sync] Skipping call ${callId} - Activity already exists.`);
          skipped++;
          continue;
        }

        // ── 4d. Insert new call activity ───────────────────
        const { error: actErr } = await supabase
          .from("lead_activities")
          .insert({
            account_id:       accountId,
            lead_id:          lead.id,
            contact_id:       contact.id,
            stage:            "call",
            event_type:       "call_completed",
            status:           actStatus,
            duration_seconds: duration ?? undefined,
            transcript:       transcript || undefined,
            recording_url:    playableRecordingUrl ?? undefined,
            started_at:       startedAt ?? undefined,
            ended_at:         endedAt ?? undefined,
            metadata: {
              omnidim_call_id: callId,
              omnidim_agent_id: sourceAgentId ?? null,
              summary,
              call_cost: callCost,
              sentiment: call.sentiment ?? call.call_sentiment ?? null,
              extracted_info: call.extracted_info ?? {},
              recording_url:  call.recording_url ?? null,
              internal_recording_url: call.internal_recording_url ?? null,
            },
          });

        if (actErr) {
          errors.push(`Activity insert failed for call ${callId}: ${actErr.message}`);
          continue;
        }

        synced++;
      } catch (err) {
        errors.push(`Unexpected error for call: ${String(err)}`);
      }
    }

    console.log(`[omnidim/sync] Done — synced: ${synced}, skipped: ${skipped}, total: ${callLogs.length}, errors: ${errors.length}`);
    if (errors.length) {
      console.error("[omnidim/sync] First 3 errors:", errors.slice(0, 3));
    }

    return NextResponse.json({
      synced,
      skipped,
      total: callLogs.length,
      errors: errors.length ? errors : undefined,
    });
  } catch (err) {
    console.error("[omnidim/sync]", err);
    const message = err instanceof Error ? err.message : "Sync failed";
    const status = message === "No account found" ? 400 : 500;
    return NextResponse.json(
      { error: message, detail: String(err) },
      { status }
    );
  }
}
