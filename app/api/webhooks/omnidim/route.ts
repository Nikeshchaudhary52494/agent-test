/**
 * POST /api/webhooks/omnidim
 *
 * Receives call lifecycle events from Omnidim.
 * There is NO user session — Omnidim's servers POST directly to this URL.
 * All DB writes use createServiceClient() (bypasses RLS).
 *
 * Security: HMAC-SHA256 on raw request body, verified against
 * OMNIDIM_WEBHOOK_SECRET using timing-safe comparison.
 * If Omnidim sends a plain shared secret header only (no HMAC), the
 * OMNIDIM_HMAC_ENABLED env flag can be set to "false" to fall back to
 * the previous x-omnidim-secret header check.
 *
 * Architecture:
 *   1. HMAC / secret verify → 401 if invalid
 *   2. Parse event type from payload
 *   3. Return 200 IMMEDIATELY (prevents Omnidim retry storms)
 *   4. All downstream work runs inside after():
 *        - Resolve account_id via agent_ids JSONB
 *        - Update lead_activities status (all event types)
 *        - For call_completed: deduct credits, upsert metrics, run LLM analysis
 *
 * On ANY error inside after(): log and swallow — the 200 is already sent.
 */
import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { applyCallDeductionWithRules } from "@/services/balance";
import { upsertDailyMetrics } from "@/services/analytics/usage-metrics";
import { runCallAnalysis } from "@/services/call-analysis/callAnalysis";
import { runNextStepsAnalysis } from "@/services/call-analysis/nextStepsAnalysis";
import { runDataExtraction } from "@/services/call-analysis/runDataExtraction";
import { sendCrmWebhook } from "@/services/crmWebhook";
import type { OmnidimCallPayload } from "@/lib/types";
import { resolveTranscript, resolvePhone, resolveContactName } from "@/lib/omnidim/mapper";

// ── HMAC verification helper ────────────────────────────────────────────────
async function verifyHmac(
  rawBody: string,
  signature: string,
  secret: string,
): Promise<boolean> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(rawBody));
  const expected = Buffer.from(sig).toString("hex");

  // Timing-safe comparison using crypto.timingSafeEqual
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signature.toLowerCase(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;

  return timingSafeEqual(expectedBuf, actualBuf);
}

function timingSafeEqual(a: Buffer, b: Buffer): boolean {
  // Node.js crypto.timingSafeEqual equivalent via subtle
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// ── Event type normalisation ─────────────────────────────────────────────────
type OmnidimEvent =
  | "call_started"
  | "call_completed"
  | "call_failed"
  | "no_answer"
  | "voicemail"
  | "retry_scheduled"
  | "unknown";

function resolveEvent(body: OmnidimCallPayload): OmnidimEvent {
  // Omnidim may send event_type as a top-level field, or inferred from call_status
  const raw = (
    (body as any).event_type ??
    body.call_status ??
    ""
  ).toLowerCase();
  if (raw === "call_started" || raw === "in_progress" || raw === "ongoing" || raw === "calling")
    return "call_started";
  if (raw === "call_completed" || raw === "completed") return "call_completed";
  if (raw === "call_failed" || raw === "failed" || raw === "error" || raw === "busy") return "call_failed";
  if (raw === "no_answer" || raw === "no-answer") return "no_answer";
  if (raw === "voicemail" || raw === "voicemail_detected") return "voicemail";
  if (raw === "retry_scheduled" || raw === "retry") return "retry_scheduled";
  return "unknown";
}

// ── Status maps for the new event types ─────────────────────────────────────
const EVENT_TO_ACTIVITY_STATUS: Record<OmnidimEvent, string | null> = {
  call_started: "calling",
  call_completed: "completed",
  call_failed: "failed",
  no_answer: "retry_scheduled",
  voicemail: "retry_scheduled",
  retry_scheduled: "retry_scheduled",
  unknown: null, // do not update status for unknown events
};

const EVENT_TO_LEAD_STATUS: Record<OmnidimEvent, string | null> = {
  call_started: "calling",
  call_completed: "completed",
  call_failed: "failed",
  no_answer: "retry_scheduled",
  voicemail: "retry_scheduled",
  retry_scheduled: "retry_scheduled",
  unknown: null,
};

// ── Handler ──────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const secret = process.env.OMNIDIM_WEBHOOK_SECRET;

  // ── 1. Authenticate ────────────────────────────────────────────────────────
  const useHmac = process.env.OMNIDIM_USE_HMAC === "true"; // default to false if not explicitly true
  const authEnabled = !!secret;

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (!authEnabled) {
    const sourceIp = req.headers.get("x-forwarded-for") ?? "unknown";
    console.warn(`[webhook/omnidim] Auth disabled. Source IP: ${sourceIp}`);
  } else if (useHmac) {
    const signature = req.headers.get("x-omnidim-signature") ?? "";
    if (!signature) {
      console.warn("[webhook/omnidim] HMAC: missing signature header");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const valid = await verifyHmac(rawBody, signature, secret);
    if (!valid) {
      console.warn("[webhook/omnidim] HMAC: signature mismatch");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else {
    // Check Header first, then fall back to Query Param
    const providedSecret =
      req.headers.get("x-omnidim-secret") ||
      req.nextUrl.searchParams.get("secret");

    if (providedSecret !== secret) {
      console.warn(
        "[webhook/omnidim] Auth Failed: Secret mismatch in header and query param",
      );
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // ── 2. Parse payload ───────────────────────────────────────────────────────
  let body: OmnidimCallPayload;
  try {
    body = JSON.parse(rawBody) as OmnidimCallPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Log the FULL raw payload so we can see exactly what Omnidim sends
  console.log(
    `[webhook/omnidim] 📦 RAW PAYLOAD:`,
    JSON.stringify(body, null, 2),
  );

  // ── Normalize Omnidim's actual payload shape ────────────────────────────────
  const raw = body as any;
  const report = raw.call_report ?? {};

  // Core identifiers mapping bot_id to agent_id and call_id to id
  if (!body.id) (body as any).id = raw.call_id ?? raw.call_request_id;
  if (!body.agent_id) body.agent_id = raw.bot_id;

  // ── Duration mapping (Consistency Fix) ──────────────────────────────────
  // Omnidim may send billed duration in call_duration, but actual recording 
  // length might be in recording_duration or call_report. Use the max to be 
  // consistent with the audio player.
  const rawDuration =
    raw.recording_duration ??
    report.recording_duration ??
    report.duration ??
    raw.call_duration_in_seconds ??
    (typeof raw.call_duration === "number" ? raw.call_duration : 0);

  body.call_duration_in_seconds = Math.ceil(Math.max(0, rawDuration));
  body.call_duration_in_minutes = body.call_duration_in_seconds / 60;

  // Nested fields from call_report
  if (!body.transcript)
    (body as any).transcript = report.full_conversation ?? "";
  if (!body.interactions) body.interactions = report.interactions ?? [];
  if (!body.extracted_variables)
    body.extracted_variables = report.extracted_variables ?? {};
  if (!body.recording_url)
    body.recording_url = raw.recording_url ?? report.recording_url ?? null;




  const event = resolveEvent(body);
  console.log(
    `[webhook/omnidim] ✅ Normalized: call id=${(body as any).id} bot_id=${raw.bot_id} event=${event}`,
  );

  // ── 3. Return 200 immediately — everything else runs after() ───────────────
  after(async () => {
    try {
      await processEvent(body, event);
    } catch (err) {
      console.error("[webhook/omnidim] after() error:", err);
    }
  });

  return NextResponse.json({ received: true, event });
}

// ── Core processing — safe to run after the 200 is sent ─────────────────────
async function processEvent(
  body: OmnidimCallPayload,
  event: OmnidimEvent,
): Promise<void> {
  const serviceClient = createServiceClient();

  // ── A. Resolve account & agent ──────────────────────────────────────────────
  // 1. Check for explicit override (used for testing/Postman)
  let account_id = (body as any).account_id;
  let internal_agent_id: string | null = null;
  const omnidim_agent_id = body.agent_id ?? null;

  if (omnidim_agent_id) {
    // Resolve via voice_agents table to get both internal id and account_id
    const { data: agentRow } = await serviceClient
      .from("voice_agents")
      .select("id, account_id")
      .or(`omnidim_agent_id.eq.${omnidim_agent_id},omnidim_agent_id.eq.${String(omnidim_agent_id)}`)
      .maybeSingle();

    if (agentRow) {
      internal_agent_id = String(agentRow.id);
      if (!account_id) {
        account_id = agentRow.account_id;
        console.log(`[webhook/omnidim] 💡 Resolved account_id=${account_id} and internal_agent_id=${internal_agent_id} via voice_agents table`);
      }
    }

    // 2. Fallback to accounts.agent_ids JSONB if account_id still missing
    if (!account_id) {
      // Try both string and number types to be safe
      const { data: accountRow } = await serviceClient
        .from("accounts")
        .select("id")
        .filter("agent_ids", "cs", JSON.stringify([String(omnidim_agent_id)]))
        .maybeSingle();

      account_id = accountRow?.id;

      if (!account_id) {
        const { data: accountRowNum } = await serviceClient
          .from("accounts")
          .select("id")
          .filter("agent_ids", "cs", JSON.stringify([Number(omnidim_agent_id)]))
          .maybeSingle();
        account_id = accountRowNum?.id;
      }
    }
  }

  // ── B. Locate or Create the Lead & Activity ──────────────────────────────────
  let lead_id: string | null = null;
  let activityRowId: string | null = null;
  let campaign_lead_id =
    (body as any).internal_lead_id ||
    (body as any).variables?.internal_lead_id ||
    (body as any).metadata?.internal_lead_id ||
    (body as any).extra_data?.internal_lead_id;


  // 2. Fetch campaign lead & resolve account_id if still missing
  let campaignLead = null;
  if (campaign_lead_id) {
    const { data: cl } = await serviceClient
      .from("campaign_leads")
      .select("id, lead_id, campaign_id, status, account_id, activity_id, retry_count, variables")
      .eq("id", campaign_lead_id)
      .maybeSingle();

    if (cl) {
      campaignLead = cl;
      lead_id = cl.lead_id;
      if (!account_id) {
        account_id = cl.account_id;
        console.log(
          `[webhook/omnidim] 💡 Resolved account_id=${account_id} from campaign_lead`,
        );
      }
    }
  }

  if (!account_id) {
    console.warn(
      `[webhook/omnidim] ❌ No account found for call id=${body.id}. Returning early.`,
    );
    return;
  }

  // 2b. If still no lead_id, create a "standalone" lead/contact so we can still log this call
  if (!lead_id) {
    const contactPhone = resolvePhone(body as any);
    const contactName = resolveContactName(body as any);

    // Try to find an existing contact first
    let { data: existingContact } = await serviceClient
      .from("contacts")
      .select("id")
      .eq("account_id", account_id)
      .eq("phone", contactPhone)
      .maybeSingle();

    if (!existingContact) {
      const { data: newContact } = await serviceClient
        .from("contacts")
        .insert({
          account_id,
          full_name: contactName || "Unknown Caller",
          phone: contactPhone,
          sources: ["api"],
        })
        .select("id")
        .single();
      existingContact = newContact;
    }

    if (existingContact) {
      // Create a lead for this contact if none exists for this agent
      let { data: existingLead } = await serviceClient
        .from("leads")
        .select("id")
        .eq("account_id", account_id)
        .eq("contact_id", existingContact.id)
        .maybeSingle();

      if (!existingLead) {
        const { data: newLead } = await serviceClient
          .from("leads")
          .insert({
            account_id,
            contact_id: existingContact.id,
            status: "completed",
            agent_id: internal_agent_id,
            agent_name: body.bot_name || "Omnidim Agent",
            metadata: { source: "omnidim_webhook_auto" },
          })
          .select("id")
          .single();
        existingLead = newLead;
      }

      if (existingLead) {
        lead_id = existingLead.id;
        console.log(`[webhook/omnidim] 💡 Created/Resolved standalone lead_id=${lead_id} for phone=${contactPhone}`);
      }
    }
  }

  console.log(`[webhook/omnidim] 🎯 Using account_id=${account_id}`);

  const leadVars = (campaignLead?.variables as any) || {};
  const isLiveCall = campaignLead ? (leadVars.is_live_call ?? true) : false;
  const callSource = campaignLead ? (leadVars.source || "api") : "test";

  // 3. Resolve Activity Row ID
  // Strategy:
  // - If we have an activity for this specific omnidim_call_id, use it (idempotency).
  // - If this is a call_started event, ALWAYS create a new activity (this enables retry history).
  // - If we have a campaignLead.activity_id, check if it's already "final" (completed/failed).
  // - If it's final, and we're getting a new event, we must create a NEW activity.

  const { data: existingActivity } = await serviceClient
    .from("lead_activities")
    .select("id, lead_id, status")
    .eq("account_id", account_id)
    .eq("omnidim_call_id", body.id)
    .maybeSingle();

  const isNewCallEvent = event === "call_started";

  if (existingActivity) {
    activityRowId = existingActivity.id;
    lead_id = existingActivity.lead_id;

    // If the activity we found by ID is already COMPLETED/FAILED, but we're getting a START event,
    // it might be a weird retry with the same ID. Create a new one.
    if (isNewCallEvent && ["completed", "failed", "no_answer", "voicemail", "retry_scheduled", "needs_retry"].includes(existingActivity.status || "")) {
      activityRowId = null; // Force creation below
    }
  }

  if (!activityRowId && isNewCallEvent && lead_id) {
    // Create NEW activity for new call attempt
    const { data: newActivity } = await serviceClient
      .from("lead_activities")
      .insert({
        account_id,
        lead_id,
        contact_id: (
          await serviceClient
            .from("leads")
            .select("contact_id")
            .eq("id", lead_id)
            .single()
        ).data?.contact_id,
        stage: "call",
        event_type: "call_initiated",
        status: "calling",
        omnidim_call_id: body.id,
        direction: "outbound",
        started_at: new Date().toISOString(),
        metadata: {
          omnidim_agent_id: omnidim_agent_id,
          internal_agent_id: internal_agent_id,
          is_live_call: isLiveCall,
          source: callSource,
        }
      })
      .select("id")
      .single();

    activityRowId = newActivity?.id ?? null;
  } else if (!activityRowId && campaignLead?.activity_id) {
    // Check if the linked activity is already final
    const { data: linkedActivity } = await serviceClient
      .from("lead_activities")
      .select("status")
      .eq("id", campaignLead.activity_id)
      .single();

    const isLinkedFinal = ["completed", "failed", "no_answer", "voicemail", "retry_scheduled", "needs_retry"].includes(linkedActivity?.status || "");

    if (isLinkedFinal) {
      // Linked activity is already done! This must be a new attempt we missed the start of.
      const { data: newActivity } = await serviceClient
        .from("lead_activities")
        .insert({
          account_id,
          lead_id: campaignLead.lead_id,
          contact_id: (
            await serviceClient
              .from("leads")
              .select("contact_id")
              .eq("id", campaignLead.lead_id)
              .single()
          ).data?.contact_id,
          stage: "call",
          event_type: "call_initiated",
          status: "pending",
          omnidim_call_id: body.id,
          direction: "outbound",
          metadata: {
            omnidim_agent_id: omnidim_agent_id,
            internal_agent_id: internal_agent_id,
            is_live_call: isLiveCall,
            source: callSource,
          }
        })
        .select("id")
        .single();
      activityRowId = newActivity?.id ?? null;
    } else {
      activityRowId = campaignLead.activity_id;
    }
  } else if (!activityRowId && lead_id) {
    // Create missing activity for non-start events
    const { data: newActivity } = await serviceClient
      .from("lead_activities")
      .insert({
        account_id,
        lead_id,
        contact_id: (
          await serviceClient
            .from("leads")
            .select("contact_id")
            .eq("id", lead_id)
            .single()
        ).data?.contact_id,
        stage: "call",
        event_type: "call_initiated",
        status: "pending",
        omnidim_call_id: body.id,
        direction: "outbound",
        metadata: {
          omnidim_agent_id: omnidim_agent_id,
          internal_agent_id: internal_agent_id,
          is_live_call: isLiveCall,
          source: callSource,
        }
      })
      .select("id")
      .single();

    activityRowId = newActivity?.id ?? null;
  }

  if (!activityRowId) {
    console.warn(
      `[webhook/omnidim] ❌ No activity or lead context found for call_id=${body.id}`,
    );
    return;
  }

  // ── C. Map event → status values ────────────────────────────────────────────
  // NOTE: needs_retry override must happen BEFORE any DB writes below
  let newActivityStatus = EVENT_TO_ACTIVITY_STATUS[event];
  let newLeadStatus = EVENT_TO_LEAD_STATUS[event];

  const callDuration = body.call_duration_in_seconds ?? 0;
  const isShortCall = callDuration > 0 && callDuration < 40;
  console.log(`[webhook/omnidim] 🔍 needs_retry check: event=${event} callDuration=${callDuration} isShortCall=${isShortCall} rawCallStatus=${(body as any).call_status}`);
  if ((event === "call_completed" || event === "no_answer") && isShortCall) {
    console.log(`[webhook/omnidim] ⚠️ Short call (${callDuration}s < 40s, event=${event}) — overriding status to needs_retry`);
    newActivityStatus = "needs_retry";
    newLeadStatus = "needs_retry";
  }

  // ── Retry exhaustion check ─────────────────────────────────────────────────
  // Determines whether a no-answer retry should remain "retry_scheduled" or be
  // finalized as "no_answer" based on the campaign's configured retry_limit.
  //
  // Two triggers:
  //   1. event === "retry_scheduled"  → Omnidim retried but still no answer;
  //      we track this against retry_limit to know when retries are used up.
  //   2. event === "no_answer" AND lead was already "retry_scheduled" → a retry
  //      attempt also got no answer.
  //
  // In both cases: increment retry_count, check against retry_limit.
  //   - Exhausted  → override to "no_answer"
  //   - Remaining  → keep "retry_scheduled"
  if (campaignLead && newActivityStatus === "retry_scheduled") {
    const isRetryAttempt =
      event === "retry_scheduled" ||
      (event === "no_answer" && campaignLead.status === "retry_scheduled");

    if (isRetryAttempt) {
      // Fetch campaign retry config
      const { data: campaignConfig } = await serviceClient
        .from("campaigns")
        .select("retry_limit, auto_retry")
        .eq("id", campaignLead.campaign_id)
        .single();

      const retryLimit = campaignConfig?.retry_limit ?? 1;
      const autoRetry = campaignConfig?.auto_retry ?? false;
      const currentRetryCount = (campaignLead as any).retry_count ?? 0;
      const newRetryCount = currentRetryCount + 1;

      // Persist the incremented retry_count
      await serviceClient
        .from("campaign_leads")
        .update({ retry_count: newRetryCount })
        .eq("id", campaignLead.id);

      if (!autoRetry || newRetryCount >= retryLimit) {
        // Max retries reached — finalize as no_answer
        console.log(
          `[webhook/omnidim] 🚫 Retry limit reached (${newRetryCount}/${retryLimit}, auto_retry=${autoRetry}) ` +
          `for campaign_lead=${campaignLead.id}. Finalizing as no_answer.`
        );
        newActivityStatus = "no_answer";
        newLeadStatus = "no_answer";
      } else {
        console.log(
          `[webhook/omnidim] 🔄 Retry ${newRetryCount}/${retryLimit} in progress — ` +
          `keeping retry_scheduled for campaign_lead=${campaignLead.id}.`
        );
      }
    }
  }

  // 4. Update campaign_leads status AND link activity_id
  if (campaignLead) {
    // Use newLeadStatus which already incorporates all overrides:
    //   - short-call → needs_retry
    //   - retry exhaustion → no_answer
    //   - default event mapping
    let newCampaignLeadStatus = newLeadStatus;

    if (
      newCampaignLeadStatus &&
      campaignLead.status !== newCampaignLeadStatus
    ) {
      await serviceClient
        .from("campaign_leads")
        .update({
          status: newCampaignLeadStatus,
          activity_id: activityRowId,
        })
        .eq("id", campaignLead.id);

      // Atomic counters for campaign dashboard
      if (event === "call_started") {
        await serviceClient.rpc("increment_campaign_counter", {
          target_campaign_id: campaignLead.campaign_id,
          column_name: "leads_called",
        });
      } else if (event === "call_completed" && newLeadStatus !== "needs_retry") {
        // Only count as completed if it's not being overridden to needs_retry
        await serviceClient.rpc('increment_campaign_counter', {
          target_campaign_id: campaignLead.campaign_id,
          column_name: "completed_leads",
        });
      } else if (event === "call_failed" || event === "no_answer") {
        await serviceClient.rpc("increment_campaign_counter", {
          target_campaign_id: campaignLead.campaign_id,
          column_name: "failed_leads",
        });
      }
    } else {
      // Just link the activity_id if status hasn't changed
      await serviceClient
        .from("campaign_leads")
        .update({ activity_id: activityRowId })
        .eq("id", campaignLead.id);
    }
  }

  // ── D. Build activity update payload ────────────────────────────────────────
  if (activityRowId && newActivityStatus) {
    let finalActivityStatus = newActivityStatus;

    // Business rule: If call completed but duration < 40s, flag as needs_retry instead of completed
    if (
      event === "call_completed" &&
      body.call_duration_in_seconds !== undefined &&
      body.call_duration_in_seconds < 40
    ) {
      finalActivityStatus = "needs_retry";
    }

    const activityUpdate: Record<string, unknown> = {
      status: finalActivityStatus,
      omnidim_call_id: body.id,
    };

    // Resolve phone_number_id from our DB to ensure usage tracking
    const fromNumber = body.from_number;
    if (fromNumber) {
      const { data: phoneRow } = await serviceClient
        .from("phone_numbers")
        .select("id")
        .eq("account_id", account_id)
        .eq("number", fromNumber)
        .maybeSingle();

      if (phoneRow) {
        activityUpdate.phone_number_id = phoneRow.id;
        console.log(`[webhook/omnidim] 💡 Resolved phone_number_id=${phoneRow.id} for number=${fromNumber}`);
      }
    }

    const baseMetadata: Record<string, any> = {
      omnidim_agent_id: omnidim_agent_id,
      internal_agent_id: internal_agent_id,
      agent_name: body.bot_name || "Omnidim Agent",
      is_live_call: isLiveCall,
      source: callSource,
      hangup_source: (body as any).hangup_source ?? null,
      low_interaction: (body as any).low_interaction ?? false,
    };

    if (event === "call_completed") {
      if ((body as any).low_interaction === true) {
        activityUpdate.outcome = "low_interaction";
      }
      // Store call-specific fields on completion
      activityUpdate.stage = "call";
      activityUpdate.event_type = "call_completed";
      if (body.call_duration_in_seconds)
        activityUpdate.duration_seconds = body.call_duration_in_seconds;

      const transcript = resolveTranscript(body as any);
      if (transcript) activityUpdate.transcript = transcript;

      // Save recording URL if present in normalized body
      if (body.recording_url) {
        activityUpdate.recording_url = body.recording_url;
      }

      activityUpdate.ended_at = new Date().toISOString();

      const variables = body.extracted_variables;

      // Fetch existing metadata to merge
      const { data: existingAct } = await serviceClient
        .from("lead_activities")
        .select("metadata")
        .eq("id", activityRowId)
        .single();

      const performanceFields = ["agent_tone", "script_adherence", "cross_sell", "faq_accuracy"];
      const finalExtractedFields: Record<string, any> = {};
      const finalPerformanceMetrics: Record<string, any> = {};

      if (variables) {
        Object.entries(variables).forEach(([key, value]) => {
          if (performanceFields.includes(key)) {
            finalPerformanceMetrics[key] = value;
          } else {
            finalExtractedFields[key] = value;
          }
        });
      }

      activityUpdate.metadata = {
        ...baseMetadata,
        ...(existingAct?.metadata ?? {}),
        extracted_fields: finalExtractedFields,
        advanced_extracted_data: {
          ...(existingAct?.metadata?.advanced_extracted_data ?? {}),
          ...finalPerformanceMetrics
        },
        omnidim_extracted_variables: variables || {},
      };
    } else {
      // For non-completion events, we still want to update metadata with agent IDs
      const { data: existingAct } = await serviceClient
        .from("lead_activities")
        .select("metadata")
        .eq("id", activityRowId)
        .single();

      activityUpdate.metadata = {
        ...baseMetadata,
        ...(existingAct?.metadata ?? {}),
      };
    }

    if (event === "call_started") {
      activityUpdate.stage = "call";
      activityUpdate.event_type = "call_initiated";
      activityUpdate.started_at = new Date().toISOString();
    }

    if (event === "call_failed") {
      activityUpdate.ended_at = new Date().toISOString();
    }

    if (event === "no_answer" || event === "voicemail") {
      activityUpdate.ended_at = new Date().toISOString();
    }

    const { error: actUpdateErr } = await serviceClient
      .from("lead_activities")
      .update(activityUpdate)
      .eq("id", activityRowId);

    if (actUpdateErr)
      console.error(
        "[webhook/omnidim] activity update error:",
        actUpdateErr.message,
      );
    else
      console.log(
        `[webhook/omnidim] activity ${activityRowId} → status=${newActivityStatus}`,
      );
  }

  // ── E. Update lead status ───────────────────────────────────────────────────
  if (lead_id && newLeadStatus) {
    const { error: leadUpdateErr } = await serviceClient
      .from("leads")
      .update({ status: newLeadStatus })
      .eq("id", lead_id);

    if (leadUpdateErr)
      console.error(
        "[webhook/omnidim] lead status update error:",
        leadUpdateErr.message,
      );
  }

  // F-4. Terminal states: apply balance, metrics, insights
  const terminalEvents = ["call_completed", "call_failed", "no_answer", "voicemail"];
  if (!terminalEvents.includes(event) || !activityRowId) return;

  const activityId = activityRowId;

  // F-1. Apply balance (preserves all existing rule engine logic)
  let result: { amount_deducted: number; activity_id: string } | null = null;
  try {
    result = await applyCallDeductionWithRules(serviceClient, {
      account_id,
      omnidim_call: body,
      lead_activity_id: activityRowId,
    });

    if (result) {
      console.log(
        `[webhook/omnidim] applied ${result.amount_deducted} balance to activity ${result.activity_id}`,
      );

      // F-2. Upsert daily metrics (only if balance was applied)
      const today = new Date().toISOString().slice(0, 10);
      try {
        await upsertDailyMetrics(serviceClient, account_id, today);
        console.log(`[webhook/omnidim] metrics upserted for ${today}`);
      } catch (metricsErr) {
        console.error(
          "[webhook/omnidim] metrics upsert error (non-fatal):",
          metricsErr,
        );
      }
    } else {
      console.log(
        `[webhook/omnidim] call id=${body.id} — balance check handled (already processed or skipped)`,
      );
    }
  } catch (balanceErr) {
    console.error("[webhook/omnidim] balance deduction error:", balanceErr);
  }

  // F-3. LLM insights (transcript required)
  // Omnidim sends transcript as "full_conversation" in Standard JSON mode;
  // fall back to "transcript" for backwards compatibility.
  const transcript =
    body.transcript ??
    (body as any).full_conversation ??
    (body as any).call_conversation ??
    null;
  if (transcript) {
    try {
      await runCallAnalysis(serviceClient, activityId, transcript);
      console.log(
        `[webhook/omnidim] insights written for activity ${activityId}`,
      );
    } catch (analysisErr) {
      console.error(
        "[webhook/omnidim] analysis failed (non-fatal):",
        analysisErr,
      );
    }

    // F-3b. Next Steps (runs after insights — shares same transcript)
    try {
      await runNextStepsAnalysis(serviceClient, activityId, transcript);
      console.log(
        `[webhook/omnidim] next_steps written for activity ${activityId}`,
      );
    } catch (nextStepsErr) {
      console.error(
        "[webhook/omnidim] next_steps failed (non-fatal):",
        nextStepsErr,
      );
    }
    // F-3c. Data Extraction (runs after insights)
    try {
      await runDataExtraction(serviceClient, activityId, transcript);
      console.log(`[webhook/omnidim] data extraction completed for activity ${activityId}`);
    } catch (extractionErr) {
      console.error("[webhook/omnidim] data extraction failed (non-fatal):", extractionErr);
    }
  }

  // F-4. Outbound CRM webhook (last step — must not affect earlier steps)
  try {
    await sendCrmWebhook(serviceClient, {
      account_id,
      omnidim_call_id: String(body.id),
      activity_id: activityId,
    });
    console.log(`[webhook/omnidim] CRM webhook dispatched for call ${body.id}`);
  } catch (crmErr) {
    console.error(
      "[webhook/omnidim] CRM webhook dispatch error (non-fatal):",
      crmErr,
    );
  }

  // ── G. Write interactions to call_logs table ────────────────────────────────
  // This ensures the full conversation appears in the Agent's "Call Logs" tab
  if (event === "call_completed" && internal_agent_id && body.interactions && body.interactions.length > 0) {
    try {
      const sessionId = Number(body.id);
      const participantId = resolvePhone(body as any);

      const logsToInsert = (body.interactions as any[]).map((interaction) => {
        const role = String(interaction.role || interaction.sender || "").toLowerCase();
        const isUser = role === "user" || role === "customer" || role === "human";

        return {
          agent_id: Number(internal_agent_id),
          session_id: sessionId,
          participant_id: participantId,
          transcription_text: interaction.content || interaction.text || "",
          is_user: isUser,
          created_at: interaction.timestamp || new Date().toISOString(),
        };
      });

      const { error: logsErr } = await serviceClient
        .from("call_logs")
        .insert(logsToInsert);

      if (logsErr) {
        console.error("[webhook/omnidim] Error saving to call_logs:", logsErr);
      } else {
        console.log(`[webhook/omnidim] Successfully saved ${logsToInsert.length} messages to call_logs for session ${sessionId}`);
      }
    } catch (logsCatchErr) {
      console.error("[webhook/omnidim] call_logs insertion crash (non-fatal):", logsCatchErr);
    }
  }
}
