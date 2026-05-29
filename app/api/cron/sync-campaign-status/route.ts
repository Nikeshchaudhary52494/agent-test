/**
 * GET /api/cron/sync-campaign-status
 *
 * Twice-daily cron worker (9:05 AM & 7:05 PM IST).
 * Fetches the live status of active campaigns from Omnidim and syncs it to our platform.
 * Secured via CRON_SECRET env var.
 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getBulkCampaign } from "@/lib/omnidim/client";

export async function GET(req: NextRequest) {
  // 1. Security Check
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const serviceClient = createServiceClient();

  // 2. Fetch all campaigns that are currently "active" in our system
  // We sync campaigns that are running or scheduled to catch transitions.
  const { data: activeCampaigns, error: fetchErr } = await serviceClient
    .from("campaigns")
    .select("id, omnidim_bulk_id, status, name")
    .not("omnidim_bulk_id", "is", null)
    .in("status", ["running", "scheduled"]);

  if (fetchErr) {
    console.error("[cron/sync-campaign-status] DB Error:", fetchErr);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }

  if (!activeCampaigns || activeCampaigns.length === 0) {
    return NextResponse.json({ success: true, message: "No active campaigns to sync." });
  }

  console.log(`[cron/sync-campaign-status] Found ${activeCampaigns.length} campaigns to check.`);

  const results = {
    total: activeCampaigns.length,
    updated: 0,
    skipped: 0,
    errors: 0,
    details: [] as string[]
  };

  // 3. Reconcile statuses with Omnidim
  for (const campaign of activeCampaigns) {
    try {
      const omnidimData = await getBulkCampaign(campaign.omnidim_bulk_id!);
      const liveStatus = omnidimData.campaign_status;

      // Mapping logic:
      // Omnidim 'in_progress' -> Platform 'running'
      // Omnidim 'paused'      -> Platform 'scheduled'
      // Omnidim 'scheduled'   -> Platform 'scheduled'
      // Omnidim 'completed'   -> Platform 'completed'
      
      let mappedStatus: string = campaign.status;
      
      if (liveStatus === "in_progress") {
        mappedStatus = "running";
      } else if (liveStatus === "paused" || liveStatus === "scheduled") {
        mappedStatus = "scheduled";
      } else if (liveStatus === "completed" || liveStatus === "archived") {
        mappedStatus = "completed";
      } else if (liveStatus === "failed") {
        mappedStatus = "failed";
      }

      if (mappedStatus !== campaign.status) {
        const { error: updateErr } = await serviceClient
          .from("campaigns")
          .update({ status: mappedStatus })
          .eq("id", campaign.id);

        if (updateErr) {
          results.errors++;
          results.details.push(`Failed to update ${campaign.name}: ${updateErr.message}`);
        } else {
          results.updated++;
          results.details.push(`Synced ${campaign.name}: ${campaign.status} -> ${mappedStatus}`);
        }
      } else {
        results.skipped++;
      }
    } catch (err: any) {
      console.error(`[cron/sync-campaign-status] Error syncing campaign ${campaign.id}:`, err.message);
      results.errors++;
      results.details.push(`Error with ${campaign.name}: ${err.message}`);
    }
  }

  return NextResponse.json({ 
    success: true, 
    summary: results 
  });
}
