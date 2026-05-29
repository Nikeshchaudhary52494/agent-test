import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { controlBulkCampaign } from "@/lib/omnidim/client";

/**
 * POST /api/campaigns/[id]/control
 * Pause or resume a campaign via Omnidim bulk call API.
 * Body: { action: "pause" | "resume" }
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

    const { accountId } = await getAccountAgentContext(supabase, user);
    const { id: campaignId } = await params;

    // Parse + validate action
    const body = await req.json().catch(() => ({}));
    const action = body.action as string | undefined;
    if (action !== "pause" && action !== "resume") {
      return NextResponse.json(
        { error: "action must be 'pause' or 'resume'" },
        { status: 400 }
      );
    }

    // Verify ownership + fetch omnidim_bulk_id
    const { data: campaign, error: campErr } = await supabase
      .from("campaigns")
      .select("id, omnidim_bulk_id, status")
      .eq("id", campaignId)
      .eq("account_id", accountId)
      .maybeSingle();

    if (campErr || !campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    if (!campaign.omnidim_bulk_id) {
      return NextResponse.json(
        { error: "Campaign is not linked to an Omnidim bulk campaign" },
        { status: 400 }
      );
    }

    // Call Omnidim
    await controlBulkCampaign(campaign.omnidim_bulk_id, action);

    // Reflect new status in our DB
    const newStatus = action === "pause" ? "scheduled" : "running";
    await supabase
      .from("campaigns")
      .update({ status: newStatus })
      .eq("id", campaignId);

    return NextResponse.json({ success: true, action, status: newStatus });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error("[api/campaigns/[id]/control] error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
