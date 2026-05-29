import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { after } from "next/server";
import { triggerSingleLead } from "@/services/leadCallTrigger";

/**
 * POST /api/campaigns/[id]/execute
 *
 * Standardized execution engine:
 * 1. Mark campaign as 'running' immediately.
 * 2. Use after() to process leads in the background.
 * 3. Each lead is pushed via triggerSingleLead which handles 
 *    Lazy Creation (first lead) and Dynamic Append (rest).
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: campaignId } = await params;
    const { accountId } = await getAccountAgentContext(supabase, user);

    // 1. Fetch campaign details
    const { data: campaign, error: cErr } = await supabase
      .from("campaigns")
      .select("*")
      .eq("id", campaignId)
      .eq("account_id", accountId)
      .single();

    if (cErr || !campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    if (campaign.status === "running") {
      return NextResponse.json({ error: "Campaign is already running" }, { status: 400 });
    }

    // 2. Fetch all queued leads
    const { data: leads, error: lErr } = await supabase
      .from("campaign_leads")
      .select("id, lead_id")
      .eq("campaign_id", campaignId)
      .eq("status", "queued")
      .order("created_at", { ascending: true });

    if (lErr) throw lErr;

    if (!leads || leads.length === 0) {
      return NextResponse.json({ error: "No queued leads found for this campaign" }, { status: 400 });
    }

    // 3. Mark campaign as running
    await supabase
      .from("campaigns")
      .update({
        status: "running",
        executed_at: new Date().toISOString()
      })
      .eq("id", campaignId);

    // 4. Process leads in the background
    after(async () => {
      console.log(`[api/campaigns/execute] Background processing started for campaign ${campaignId}. Count: ${leads.length}`);
      
      for (const lead of leads) {
        try {
          // Re-fetch campaign in each iteration to get the latest omnidim_bulk_id (Lazy Creation might have filled it)
          const { data: currentCampaign } = await supabase
            .from("campaigns")
            .select("omnidim_bulk_id")
            .eq("id", campaignId)
            .single();

          await triggerSingleLead(
            supabase,
            lead.id,
            lead.lead_id,
            { 
              id: campaignId, 
              omnidim_bulk_id: currentCampaign?.omnidim_bulk_id ?? "",
              account_id: accountId
            }
          );
        } catch (err) {
          console.error(`[api/campaigns/execute] Failed to trigger lead ${lead.id}:`, err);
        }
      }
      
      console.log(`[api/campaigns/execute] Background processing completed for campaign ${campaignId}`);
    });

    return NextResponse.json({
      success: true,
      message: "Campaign launched successfully. Leads are being processed in the background.",
      leads_count: leads.length
    });

  } catch (err) {
    console.error("[api/campaigns/execute] POST error:", err);
    return NextResponse.json({
      error: err instanceof Error ? err.message : "Internal server error"
    }, { status: 500 });
  }
}
