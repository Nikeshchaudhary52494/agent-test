import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";

/**
 * GET /api/campaigns/[id]
 * Fetch single campaign details.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    const { id: campaignId } = await params;

    const { data: campaign, error } = await supabase
      .from("campaigns")
      .select(`
        *,
        voice_agents(name),
        accounts!campaigns_account_id_fkey (
          webhook_secret
        )
      `)
      .eq("id", campaignId)
      .eq("account_id", accountId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    // 1.5. On-demand sync with Omnidim for active campaigns
    let currentCampaign = campaign;
    if (campaign.omnidim_bulk_id && (campaign.status === "running" || campaign.status === "scheduled")) {
      try {
        const { getBulkCampaign } = await import("@/lib/omnidim/client");
        const omnidimData = await getBulkCampaign(campaign.omnidim_bulk_id);
        const liveStatus = omnidimData.campaign_status;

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

        const updatePayload: any = {};
        if (mappedStatus !== campaign.status) {
          updatePayload.status = mappedStatus;
        }

        // Sync counters from Omnidim summary if available
        if (omnidimData.summary) {
          updatePayload.completed_leads = omnidimData.summary.completed || 0;
          updatePayload.failed_leads = (omnidimData.summary.failed || 0) + (omnidimData.summary.busy || 0) + (omnidimData.summary.no_answer || 0);
          updatePayload.total_leads = omnidimData.summary.total_contacts || campaign.total_leads;
        }

        if (Object.keys(updatePayload).length > 0) {
          const { data: updated } = await supabase
            .from("campaigns")
            .update(updatePayload)
            .eq("id", campaignId)
            .select()
            .single();
          if (updated) currentCampaign = { ...campaign, ...updated };
        }
      } catch (err) {
        console.error(`[api/campaigns/${campaignId}] On-demand sync failed:`, err);
      }
    }

    // Fetch Omnidim phone numbers to map ID to string
    let representative_number = "+1 (555) 000-0000";
    try {
      const { fetchPhoneNumbers } = await import("@/lib/omnidim/client");
      const omnidimPhones = await fetchPhoneNumbers();
      const phone = omnidimPhones.find(p => p.id && Number(p.id) === currentCampaign.omnidim_phone_id);
      if (phone) representative_number = phone.phone_number || representative_number;
    } catch (err) {
      console.error("[api/campaigns/[id]] Failed to fetch Omnidim phone numbers:", err);
    }

    // 1.6. Calculate Total Spent (Sum of amount_deducted from lead_activities)
    let total_spent = 0;
    try {
      // Find all activities linked to this campaign's leads
      const { data: campaignLeadsWithActivity } = await supabase
        .from("campaign_leads")
        .select("activity_id")
        .eq("campaign_id", campaignId)
        .not("activity_id", "is", null);
      
      const activityIds = (campaignLeadsWithActivity ?? []).map(cl => cl.activity_id);
      
      if (activityIds.length > 0) {
        const { data: spentData } = await supabase
          .from("lead_activities")
          .select("amount_deducted")
          .in("id", activityIds);
        
        total_spent = (spentData ?? []).reduce((acc, curr) => acc + (curr.amount_deducted || 0), 0);
      }
    } catch (err) {
      console.error(`[api/campaigns/${campaignId}] Failed to calculate total spent:`, err);
    }

    const mappedCampaign = {
      ...currentCampaign,
      agent_name: currentCampaign.voice_agents?.name || currentCampaign.omnidim_agent_name || "Unknown Agent",
      representative_number,
      webhook_secret: (currentCampaign as any).accounts?.webhook_secret,
      total_spent
    };

    return NextResponse.json({ campaign: mappedCampaign });
  } catch (err) {
    console.error("[api/campaigns/[id]] GET error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/campaigns/[id]
 * Delete a campaign and its associated leads/logs (via cascade).
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    const { id: campaignId } = await params;

    // 1. Fetch campaign to get omnidim_campaign_id
    const { data: campaign, error: fetchErr } = await supabase
      .from("campaigns")
      .select("omnidim_bulk_id")
      .eq("id", campaignId)
      .eq("account_id", accountId)
      .single();

    if (fetchErr || !campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    // 2. Delete from Omnidimension if exists
    if (campaign.omnidim_bulk_id) {
      try {
        console.log(`[api/campaigns/${campaignId}] Attempting to delete Omnidim Bulk Campaign ID: ${campaign.omnidim_bulk_id}`);
        const { deleteBulkCall } = await import("@/lib/omnidim/client");
        const omniRes = await deleteBulkCall(campaign.omnidim_bulk_id);
        console.log(`[api/campaigns/${campaignId}] Omnidim Delete Result:`, JSON.stringify(omniRes));
      } catch (err: any) {
        console.error(`[api/campaigns/${campaignId}] Omnidim Delete Failed:`, err.message || err);
        // We continue to ensure local DB is cleaned up even if external sync fails
      }
    } else {
      console.log(`[api/campaigns/${campaignId}] No omnidim_bulk_id found, skipping external delete.`);
    }

    // 3. Delete from Supabase
    const { error: deleteErr } = await supabase
      .from("campaigns")
      .delete()
      .eq("id", campaignId)
      .eq("account_id", accountId);

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/campaigns/[id]] DELETE error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
