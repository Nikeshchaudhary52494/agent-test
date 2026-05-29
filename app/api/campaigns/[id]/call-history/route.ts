import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";

/**
 * GET /api/campaigns/[id]/call-history
 * Returns the leads for a specific campaign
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

    // 1. Verify campaign ownership
    const { data: campaign, error: cErr } = await supabase
      .from("campaigns")
      .select("id")
      .eq("id", campaignId)
      .eq("account_id", accountId)
      .single();

    if (cErr || !campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    // 2. Fetch leads
    const { data: leads, error: lErr } = await supabase
      .from("campaign_leads")
      .select(`
        id, 
        status, 
        variables, 
        created_at,
        lead_activities (
          outcome
        )
      `)
      .eq("campaign_id", campaignId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (lErr) throw lErr;

    return NextResponse.json({ leads });
  } catch (err) {
    console.error("[api/campaigns/call-history] GET error:", err);
    return NextResponse.json({ 
      error: err instanceof Error ? err.message : "Internal server error" 
    }, { status: 500 });
  }
}
