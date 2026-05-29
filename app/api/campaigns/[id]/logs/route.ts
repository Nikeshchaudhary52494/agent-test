import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";

/**
 * GET /api/campaigns/[id]/logs
 * Fetch activity logs for a campaign, derived from campaign_leads status changes.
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

    const { id: campaignId } = await params;
    const { accountId } = await getAccountAgentContext(supabase, user);

    // Verify campaign belongs to account
    const { data: campaign } = await supabase
      .from("campaigns")
      .select("id, name, status, created_at, executed_at")
      .eq("id", campaignId)
      .eq("account_id", accountId)
      .single();

    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    // Fetch all leads with their status and timestamps
    const { data: leads, error } = await supabase
      .from("campaign_leads")
      .select("id, status, variables, created_at, updated_at")
      .eq("campaign_id", campaignId)
      .order("updated_at", { ascending: false });

    if (error) throw error;

    // Build activity log from campaign and lead events
    const logs: any[] = [];

    // Campaign created event
    logs.push({
      id: `${campaignId}-created`,
      datetime: campaign.created_at,
      activity_type: "Created",
      initiated_by: "User",
      description: `Campaign "${campaign.name}" was created with ${leads?.length || 0} leads queued.`
    });

    // Campaign executed event
    if (campaign.executed_at) {
      logs.push({
        id: `${campaignId}-executed`,
        datetime: campaign.executed_at,
        activity_type: "Launched",
        initiated_by: "User",
        description: `Bulk call execution triggered via Omnidim API.`
      });
    }

    // Per-lead events based on status
    for (const lead of (leads || [])) {
      const phone = lead.variables?.phone_number || "Unknown";
      const name = lead.variables?.customer_name || phone;

      if (lead.status === "completed") {
        logs.push({
          id: `${lead.id}-completed`,
          datetime: lead.updated_at,
          activity_type: "Completed",
          initiated_by: "System",
          description: `Call to ${name} (${phone}) completed successfully.`
        });
      } else if (lead.status === "failed") {
        logs.push({
          id: `${lead.id}-failed`,
          datetime: lead.updated_at,
          activity_type: "Failed",
          initiated_by: "System",
          description: `Call to ${name} (${phone}) failed. Lead marked for retry.`
        });
      } else if (lead.status === "calling") {
        logs.push({
          id: `${lead.id}-calling`,
          datetime: lead.updated_at,
          activity_type: "Calling",
          initiated_by: "System",
          description: `Dialing ${name} (${phone})...`
        });
      }
    }

    // Campaign completed event
    if (campaign.status === "completed") {
      logs.push({
        id: `${campaignId}-completed`,
        datetime: campaign.executed_at || campaign.created_at,
        activity_type: "Completed",
        initiated_by: "System",
        description: `Bulk call campaign completed.`
      });
    }

    // Sort newest first
    logs.sort((a, b) => new Date(b.datetime).getTime() - new Date(a.datetime).getTime());

    return NextResponse.json({ logs });
  } catch (err) {
    console.error("[api/campaigns/logs] GET error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
