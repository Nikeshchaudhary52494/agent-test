/**
 * GET /api/cron/drain-leads
 *
 * Cron endpoint — must only be called by Vercel's cron scheduler.
 * Secured via CRON_SECRET env var.
 *
 * Processes up to LEADS_PER_ACCOUNT queued leads per account per run.
 * This ensures fairness — one busy account cannot starve another.
 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { triggerSingleLead } from "@/services/leadCallTrigger";

// How many leads to process per account per cron run.
// Lower this during testing; raise it in production.
const LEADS_PER_ACCOUNT = 8;

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const serviceClient = createServiceClient();

  // ── 1. Find all distinct accounts that have queued leads ──────────────────
  const { data: allQueued, error } = await serviceClient
    .from("campaign_leads")
    .select(`
      id,
      lead_id,
      campaigns!inner (
        id,
        account_id,
        omnidim_bulk_id,
        campaign_type
      )
    `)
    .in("status", ["queued", "retry_pending"])
    .eq("campaigns.campaign_type", "webhook");

  if (error) {
    console.error("[drain-leads] DB error:", error);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  if (!allQueued || allQueued.length === 0) {
    console.log("[drain-leads] No leads to drain.");
    return NextResponse.json({ success: true, triggered: 0 });
  }

  // ── 2. Group by account_id, take up to LEADS_PER_ACCOUNT per account ──────
  const byAccount = new Map<string, typeof allQueued>();
  for (const lead of allQueued) {
    const camp = lead.campaigns as any;
    const accountId = camp?.account_id;
    if (!accountId) continue;
    if (!byAccount.has(accountId)) byAccount.set(accountId, []);
    const bucket = byAccount.get(accountId)!;
    if (bucket.length < LEADS_PER_ACCOUNT) bucket.push(lead);
  }

  const leadsToProcess = Array.from(byAccount.values()).flat();
  console.log(`[drain-leads] Found ${allQueued.length} queued total. Processing ${leadsToProcess.length} leads across ${byAccount.size} account(s).`);

  // ── 3. Trigger each selected lead ─────────────────────────────────────────
  let triggered = 0;
  let failed = 0;

  for (const lead of leadsToProcess) {
    const camp = lead.campaigns as any;
    if (!camp?.omnidim_bulk_id) {
      console.warn(`[drain-leads] Campaign ${camp?.id} has no omnidim_bulk_id — skipping lead ${lead.id}`);
      failed++;
      continue;
    }
    try {
      await triggerSingleLead(serviceClient, lead.id, lead.lead_id, {
        id: camp.id,
        omnidim_bulk_id: camp.omnidim_bulk_id,
        account_id: camp.account_id,
      });
      triggered++;
    } catch (err) {
      console.error(`[drain-leads] Failed to trigger lead ${lead.id}:`, err);
      failed++;
    }
  }

  console.log(`[drain-leads] Done — triggered=${triggered} failed=${failed}`);
  return NextResponse.json({ success: true, triggered, failed });
}
