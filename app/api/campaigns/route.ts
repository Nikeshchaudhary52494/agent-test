import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { createServiceClient } from "@/lib/supabase/server";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { createBulkCall } from "@/lib/omnidim/client";

/**
 * GET /api/campaigns
 * List all campaigns for the account.
 */
export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);

    const { data: accountData } = await supabase
      .from("accounts")
      .select("webhook_secret")
      .eq("id", accountId)
      .single();

    const { data, error } = await supabase
      .from("campaigns")
      .select("*, voice_agents(name)")
      .eq("account_id", accountId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Fetch Omnidim phone numbers to map ID to string
    let phoneMap: Record<number, string> = {};
    try {
      const { fetchPhoneNumbers } = await import("@/lib/omnidim/client");
      const omnidimPhones = await fetchPhoneNumbers();
      omnidimPhones.forEach(p => {
        if (p.id) phoneMap[Number(p.id)] = p.phone_number || "";
      });
    } catch (err) {
      console.error("[api/campaigns] Failed to fetch Omnidim phone numbers:", err);
    }

    const mappedData = (data ?? []).map((c: any) => ({
      ...c,
      agent_name: c.voice_agents?.name || c.omnidim_agent_name || "Unknown Agent",
      representative_number: phoneMap[c.omnidim_phone_id] || "+1 (555) 000-0000",
      outbound_numbers: c.outbound_numbers || [],
      calls_per_number: c.calls_per_number || 1,
      webhook_secret: accountData?.webhook_secret
    }));

    return NextResponse.json(mappedData);
  } catch (err) {
    console.error("[api/campaigns] GET error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/campaigns
 * Create a new draft campaign.
 */
export async function POST(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    const body = await req.json();

    // Basic validation
    const { 
      name, 
      agent_id, 
      concurrency_limit = 1,
      campaign_type = "batch",
      outbound_numbers = [],
      timezone = "UTC",
      daily_start_time = "09:00",
      daily_stop_time = "18:00",
      retry_schedule_type = "immediate",
      reschedule_enabled = false
    } = body;

    if (!name || !agent_id) {
      return NextResponse.json({ error: "Missing name or agent_id" }, { status: 400 });
    }

    // Resolve Omnidim Agent Info
    const { data: agentRow } = await supabase
      .from("voice_agents")
      .select("omnidim_agent_id, name")
      .eq("id", agent_id)
      .single();

    if (!agentRow?.omnidim_agent_id) {
      return NextResponse.json({ error: "Agent not found or not synced with Omnidim" }, { status: 400 });
    }

    // For now, take the first outbound number as the primary phone for the campaign record
    // In a more complex setup, we might store multiple.
    let omnidim_phone_id = body.omnidim_phone_id; 

    if (!omnidim_phone_id && Array.isArray(outbound_numbers) && outbound_numbers.length > 0) {
      omnidim_phone_id = outbound_numbers[0];
    }

    if (!omnidim_phone_id) {
      return NextResponse.json({ error: "Please select at least one outbound phone number" }, { status: 400 });
    }

    console.log(`[api/campaigns] Resolved Omnidim Info — Agent: ${agentRow.omnidim_agent_id}, Phone: ${omnidim_phone_id}`);

    const { data, error } = await supabase
      .from("campaigns")
      .insert({
        account_id: accountId,
        name,
        agent_id,
        omnidim_agent_id: agentRow.omnidim_agent_id,
        omnidim_agent_name: agentRow.name,
        omnidim_phone_id,
        outbound_numbers: (outbound_numbers || []).map((n: string | number) => Number(n)),
        calls_per_number: Number(body.calls_per_number || 1),
        concurrency_limit,
        campaign_type,
        status: campaign_type === "webhook" ? "running" : "draft",
        timezone,
        is_scheduled: false,
        auto_retry: false,
        auto_retry_schedule: retry_schedule_type === "next_day" ? "next_day" : "immediately",
        retry_limit: 1
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (campaign_type === "webhook") {
      try {
        const serviceClient = createServiceClient();
        
        const { data: accountData } = await serviceClient
          .from("accounts")
          .select("webhook_secret")
          .eq("id", accountId)
          .single();
        
        const updateData: any = { default_campaign_id: data.id };
        if (!accountData?.webhook_secret) {
          updateData.webhook_secret = crypto.randomUUID();
        }

        const { error: updateError } = await serviceClient.from("accounts").update(updateData).eq("id", accountId);
        if (updateError) {
          console.error("[api/campaigns] Failed to update account webhook config:", updateError);
        }
      } catch (err) {
        console.error("[api/campaigns] Failed to setup account webhook config:", err);
      }
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/campaigns] POST error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
