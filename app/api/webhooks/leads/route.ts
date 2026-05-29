/**
 * POST /api/webhooks/call-history
 *
 * Per-account inbound lead ingestion webhook.
 * Authenticates via x-webhook-secret header → resolves account + default campaign.
 * Stores leads into existing contacts/call-history/campaign_leads pipeline.
 * Returns 200 immediately; call trigger runs in after().
 *
 * Security: createServiceClient() (bypasses RLS) — no user session.
 */
import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { triggerSingleLead } from "@/services/leadCallTrigger";
import { normalizePhone } from "@/lib/omnidim/mapper";
import { evaluatePreUsageGate } from "@/lib/balanceRuleEngine";
import { getRestrictedUsed } from "@/services/balance";
import type { BalanceAccountRuleState } from "@/lib/types";

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function createLimit(concurrency: number) {
  let active = 0;
  const queue: Array<() => void> = [];
  const next = () => {
    active--;
    if (queue.length > 0) queue.shift()!();
  };
  return async <T>(fn: () => Promise<T>): Promise<T> => {
    if (active >= concurrency) await new Promise<void>(resolve => queue.push(resolve));
    active++;
    try { return await fn(); } finally { next(); }
  };
}

export async function POST(req: NextRequest) {
  const serviceClient = createServiceClient();

  // ── 1. Auth ────────────────────────────────────────────────────────────────
  const authHeader = req.headers.get("Authorization")?.trim();
  let secret = "";

  if (authHeader?.startsWith("Bearer ")) {
    secret = authHeader.substring(7).trim();
  } else {
    // Fallback for transition period
    secret = req.headers.get("x-webhook-secret")?.trim() || "";
  }

  if (!secret) {
    return NextResponse.json({ success: false, message: "Unauthorized - Missing Bearer Token" }, { status: 401 });
  }

  const { data: account } = await serviceClient
    .from("accounts")
    .select(`
      id, 
      default_campaign_id,
      status,
      remaining_balance,
      initial_restriction_active,
      restricted_limit,
      restriction_started_at,
      restricted_alert_sent,
      global_alert_sent,
      purchase_phase
    `)
    .eq("webhook_secret", secret)
    .maybeSingle();

  if (!account?.id || !account.default_campaign_id) {
    return NextResponse.json({ success: false, message: "Unauthorized - Invalid Token" }, { status: 401 });
  }

  // ── 1.5 Balance Check ───────────────────────────────────────────────────────
  let restrictedUsed = 0;
  if (account.initial_restriction_active) {
    restrictedUsed = await getRestrictedUsed(serviceClient, account.id);
  }

  const gate = evaluatePreUsageGate(account as unknown as BalanceAccountRuleState, restrictedUsed);
  if (!gate.allowed) {
    console.warn(`[webhooks/call-history] Blocked account ${account.id} - ${gate.reason}`);
    return NextResponse.json({
      success: false,
      message: "First add balance to the account",
      reason: gate.reason
    }, { status: 403 });
  }

  // ── 2. Parse Payload ───────────────────────────────────────────────────────
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, message: "Invalid JSON" }, { status: 400 });
  }

  const requested_campaign_id = body.campaign_id;

  // Extract array of leads or fallback to single lead from body
  let rawLeads: any[] = [];
  if (Array.isArray(body.leads)) {
    rawLeads = body.leads;
  } else if (body.phone_number || body.phone || body.mobile || body.seller_name || body.name || body.customer_name) {
    // It's a single lead flat object
    const { campaign_id, ...leadData } = body;
    rawLeads = [leadData];
  }

  if (!rawLeads || rawLeads.length === 0) {
    return NextResponse.json({ success: false, message: "No leads provided. Use { leads: [...] }" }, { status: 422 });
  }

  // ── 3. Validate Leads ──────────────────────────────────────────────────────
  const results: any[] = [];
  const validInputs: any[] = [];

  for (const raw of rawLeads) {
    const raw_phone = String(raw.phone_number || raw.phone || raw.mobile || "");
    const raw_name = String(raw.seller_name || raw.name || raw.customer_name || "");
    const raw_store = String(raw.store_name || raw.business_name || "Unknown Store");
    const raw_company = raw.company || raw.company_name || raw.store_name || raw.business_name || null;
    const raw_store_id = raw.store_id || null;

    if (!raw_name.trim()) {
      results.push({ lead: raw, status: "failed", error: "seller_name (or name) is required" });
      continue;
    }
    if (!raw_phone.trim()) {
      results.push({ lead: raw, status: "failed", error: "phone_number (or phone) is required" });
      continue;
    }

    const normalizedPhone = normalizePhone(raw_phone);
    if (normalizedPhone.length < 10) {
      results.push({ lead: raw, status: "failed", error: "phone_number must be a valid 10+ digit number" });
      continue;
    }

    // Extract custom variables dynamically
    const {
      phone_number: _p, phone: _p2, mobile: _p3,
      seller_name: _n, name: _n2, customer_name: _n3,
      store_name: _s, business_name: _s2,
      company: _co, company_name: _co2,
      store_id: _sid,
      campaign_id: _c,
      ...custom_variables
    } = raw;

    validInputs.push({
      original: raw,
      normalizedPhone,
      raw_name: raw_name.trim(),
      raw_store: raw_store.trim(),
      raw_company: raw_company ? String(raw_company).trim() : null,
      raw_store_id: raw_store_id ? String(raw_store_id).trim() : null,
      custom_variables
    });
  }

  if (validInputs.length === 0) {
    return NextResponse.json({
      success: true,
      message: "Processed batch, all leads failed validation.",
      summary: { total: rawLeads.length, queued: 0, failed: results.length },
      results
    }, { status: 200 }); // Status 200 even if all failed validation (Batch Partial Success pattern)
  }

  // ── 4. Fetch campaign ──────────────────────────────────────────────────────
  let campaignIdToUse = account.default_campaign_id;
  let routingMethod = "account_default";

  if (requested_campaign_id && typeof requested_campaign_id === "string") {
    const { data: requestedCampaign } = await serviceClient
      .from("campaigns")
      .select("id")
      .eq("id", requested_campaign_id)
      .eq("account_id", account.id)
      .maybeSingle();

    if (requestedCampaign) {
      campaignIdToUse = requestedCampaign.id;
      routingMethod = "explicit_body";
    } else {
      console.warn(`[webhooks/call-history] ⚠️ Requested campaign ${requested_campaign_id} not found or unauthorized for account ${account.id}. Falling back to default: ${campaignIdToUse}`);
      routingMethod = "fallback_to_default";
    }
  }

  const { data: campaign } = await serviceClient
    .from("campaigns")
    .select("id, name, omnidim_phone_id, concurrency_limit, total_leads, omnidim_bulk_id, omnidim_agent_id, campaign_type")
    .eq("id", campaignIdToUse)
    .maybeSingle();

  if (!campaign || !campaign.omnidim_phone_id) {
    return NextResponse.json({ success: false, message: "Campaign misconfigured or missing omnidim_phone_id" }, { status: 500 });
  }

  // Resolve internal agent ID for analytics mapping
  let internalAgentId: string | null = null;
  if (campaign.omnidim_agent_id) {
    const { data: agentRow } = await serviceClient
      .from("voice_agents")
      .select("id")
      .eq("omnidim_agent_id", String(campaign.omnidim_agent_id))
      .maybeSingle();
    if (agentRow) internalAgentId = String(agentRow.id);
  }

  // ── 5. Bulk DB Upserts ──────────────────────────────────────────────────────
  // Step A: Upsert Contacts
  const contactsToUpsert = validInputs.map(input => ({
    account_id: account.id,
    phone: input.normalizedPhone,
    full_name: input.raw_name,
    sources: ["webhook"],
    ...(input.raw_company ? { company: input.raw_company } : {}),
    metadata: {
      ...(input.raw_store_id ? { store_id: input.raw_store_id } : {}),
    },
  }));

  const { data: upsertedContacts, error: contactErr } = await serviceClient
    .from("contacts")
    .upsert(contactsToUpsert, { onConflict: "account_id,phone" })
    .select("id, phone");

  if (contactErr || !upsertedContacts) {
    console.error("[webhooks/call-history] Contacts bulk upsert failed:", contactErr?.message);
    return NextResponse.json({ success: false, message: "Internal server error during contacts upsert" }, { status: 500 });
  }

  // Map contact ID to each input based on normalizedPhone
  const phoneToContactId = new Map(upsertedContacts.map(c => [c.phone, c.id]));
  validInputs.forEach(input => {
    input.contact_id = phoneToContactId.get(input.normalizedPhone);
  });

  // Step B: Upsert Leads
  const leadsToUpsert = validInputs.map(input => ({
    account_id: account.id,
    contact_id: input.contact_id,
    status: "pending"
  }));

  const { data: upsertedLeads, error: leadErr } = await serviceClient
    .from("leads")
    .upsert(leadsToUpsert, { onConflict: "account_id,contact_id" })
    .select("id, contact_id");

  if (leadErr || !upsertedLeads) {
    console.error("[webhooks/call-history] Leads bulk upsert failed:", leadErr?.message);
    return NextResponse.json({ success: false, message: "Internal server error during leads upsert" }, { status: 500 });
  }

  const contactToLeadId = new Map(upsertedLeads.map(l => [l.contact_id, l.id]));
  validInputs.forEach(input => {
    input.lead_id = contactToLeadId.get(input.contact_id);
    input.activity_id = crypto.randomUUID();
    input.campaign_lead_id = crypto.randomUUID();
  });

  // Step C: Bulk Insert lead_activities
  const activitiesToInsert = validInputs.map(input => ({
    id: input.activity_id,
    account_id: account.id,
    lead_id: input.lead_id,
    contact_id: input.contact_id,
    stage: "pre_call",
    event_type: "lead_queued",
    status: "queued",
    direction: "outbound",
    metadata: {
      omnidim_agent_id: campaign.omnidim_agent_id,
      internal_agent_id: internalAgentId,
      routing_method: routingMethod
    }
  }));

  const { error: actErr } = await serviceClient.from("lead_activities").insert(activitiesToInsert);
  if (actErr) {
    console.error("[webhooks/call-history] lead_activities bulk insert failed:", actErr.message);
  }

  // Step D: Bulk Upsert campaign_leads
  const campaignLeadsToUpsert = validInputs.map(input => ({
    // We try to reuse our generated UUID if inserting, otherwise upsert ignores it
    id: input.campaign_lead_id,
    campaign_id: campaign.id,
    lead_id: input.lead_id,
    account_id: account.id,
    activity_id: input.activity_id,
    status: "queued",
    retry_count: 0,
    variables: {
      phone_number: input.normalizedPhone,
      seller_name: input.raw_name,
      store_name: input.raw_store,
      internal_lead_id: input.campaign_lead_id,
      source: "api",
      is_live_call: true,
      ...input.custom_variables,
    }
  }));

  const { data: upsertedCampaignLeads, error: clErr } = await serviceClient
    .from("campaign_leads")
    .upsert(campaignLeadsToUpsert, { onConflict: "campaign_id,lead_id" })
    .select("id, lead_id");

  if (clErr || !upsertedCampaignLeads) {
    console.error("[webhooks/call-history] campaign_leads bulk upsert failed:", clErr?.message);
    return NextResponse.json({ success: false, message: "Internal server error during campaign_leads upsert" }, { status: 500 });
  }

  const leadToCampaignLeadId = new Map(upsertedCampaignLeads.map(cl => [cl.lead_id, cl.id]));
  validInputs.forEach(input => {
    input.actual_campaign_lead_id = leadToCampaignLeadId.get(input.lead_id);
    results.push({
      phone: input.normalizedPhone,
      status: "queued",
      lead_id: input.lead_id,
      campaign_lead_id: input.actual_campaign_lead_id
    });
  });

  // Step E: Increment Campaign Counter
  // Using RPC to avoid race conditions with concurrent webhook requests
  const { error: rpcErr } = await serviceClient.rpc('increment_total_leads', {
    campaign_id: campaign.id,
    amount: validInputs.length
  });

  if (rpcErr) {
    console.error("[webhooks/call-history] Failed to increment total_leads:", rpcErr);
  }

  console.log(`[webhooks/call-history] Batch ingested — account=${account.id} valid=${validInputs.length} invalid=${results.length - validInputs.length}`);

  // ── 6. Background Processing (after) ───────────────────────────────────────
  after(async () => {
    // We allow proceeding even without omnidim_bulk_id because triggerSingleLead handles Lazy Creation
    try {
      const CHUNK_DELAY = parseInt(process.env.OMNIDIM_CHUNK_DELAY_MS || "5000", 10);
      const CHUNK_SIZE = 8;
      const MAX_IN_AFTER = 16; //when leads uploaded, how much will be max dialed immediately - if 50 uploaded, 20 will immediately get dialed

      const leadsToProcess = validInputs.slice(0, MAX_IN_AFTER);
      const limit = createLimit(2); // Concurrency 2 for dispatch

      for (let i = 0; i < leadsToProcess.length; i += CHUNK_SIZE) {
        const chunk = leadsToProcess.slice(i, i + CHUNK_SIZE);

        await Promise.allSettled(
          chunk.map(lead => limit(() => triggerSingleLead(serviceClient, lead.actual_campaign_lead_id, lead.lead_id, {
            id: campaign.id,
            omnidim_bulk_id: campaign.omnidim_bulk_id,
            account_id: account.id,
          })))
        );

        if (i + CHUNK_SIZE < leadsToProcess.length) {
          await delay(CHUNK_DELAY);
        }
      }

      if (validInputs.length > MAX_IN_AFTER) {
        console.log(`[webhooks/call-history] Left ${validInputs.length - MAX_IN_AFTER} leads queued for the drain-leads cron.`);
      }

    } catch (err) {
      console.error("[webhooks/call-history] after() trigger failed:", err);
    }
  });

  return NextResponse.json({
    success: true,
    message: `Processed ${rawLeads.length} leads`,
    summary: {
      total: rawLeads.length,
      queued: validInputs.length,
      failed: rawLeads.length - validInputs.length
    },
    results
  });
}
