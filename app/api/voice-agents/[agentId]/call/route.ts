import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { dispatchCall } from "@/lib/omnidim/client";

function normalizePhoneNumber(phone: string) {
  let cleaned = phone.replace(/\s+/g, "").trim();
  // If it's 10 digits and doesn't start with +, assume it's an Indian number and add +91
  if (/^\d{10}$/.test(cleaned)) {
    cleaned = "+91" + cleaned;
  }
  // If it starts with 91 and has 12 digits total, add +
  if (/^91\d{10}$/.test(cleaned)) {
    cleaned = "+" + cleaned;
  }
  return cleaned;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> },
) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { agentId } = await params;
    const { accountId } = await getAccountAgentContext(supabase, user);

    const { data: agentRow, error: agentError } = await supabase
      .from("voice_agents")
      .select("id, name, omnidim_agent_id, integrations")
      .eq("id", agentId)
      .eq("account_id", accountId)
      .single();

    if (agentError || !agentRow) {
      return NextResponse.json(
        { error: "Agent not found or unauthorized" },
        { status: 404 },
      );
    }

    if (!agentRow.omnidim_agent_id) {
      return NextResponse.json(
        { error: "This agent is not synced with Omnidimension." },
        { status: 400 },
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawPhone = body?.to || body?.phone || "";
    const phoneNumber = normalizePhoneNumber(rawPhone);

    if (!phoneNumber) {
      return NextResponse.json(
        { error: "A destination phone number is required" },
        { status: 400 },
      );
    }

    // Resolve the outbound phone number ID
    const { data: phoneRows } = await supabase
      .from("phone_numbers")
      .select("number, label")
      .eq("account_id", accountId)
      .eq("status", "active")
      .neq("number", "+911141194417") // Exclude the broken number
      .order("created_at", { ascending: false }) // Prefer the most recently added number
      .limit(1);

    if (!phoneRows || phoneRows.length === 0) {
       return NextResponse.json({ error: "No active phone number found for this account" }, { status: 400 });
    }

    // Match the number in Omnidim to get the ID using robust normalization
    const { fetchPhoneNumbers } = await import("@/lib/omnidim/client");
    const omniNumbers = await fetchPhoneNumbers();
    const normalize = (p: string) => p.replace(/\D/g, "");
    
    const dbPhoneNormalized = normalize(phoneRows[0].number);
    const matchingNumber = omniNumbers.find(n => normalize(n.phone_number || "") === dbPhoneNormalized);
    
    if (!matchingNumber) {
       console.error(`[api/voice-agents/call] No Omnidim match for ${phoneRows[0].number} (normalized: ${dbPhoneNormalized})`);
       return NextResponse.json({ error: "Configured phone number not found in Omnidimension" }, { status: 400 });
    }

    const extractionConfig = (agentRow.integrations as any)?.extraction_config || [];
    const webhookBaseUrl = process.env.WEBHOOK_BASE_URL || "https://platform.thinklylabs.com";
    const webhookSecret = process.env.OMNIDIM_WEBHOOK_SECRET || "";
    const webhookUrl = `${webhookBaseUrl}/api/webhooks/omnidim${webhookSecret ? `?secret=${webhookSecret}` : ""}`;

    console.log(`[api/voice-agents/call] Dispatching direct test call: Agent=${agentRow.omnidim_agent_id} OutboundPhone=${matchingNumber.id} TargetPhone=${phoneNumber}`);

    const response = await dispatchCall({
      agent_id: Number(agentRow.omnidim_agent_id),
      to_number: phoneNumber,
      from_number_id: Number(matchingNumber.id),
      post_call_actions: {
        webhook: {
          enabled: true,
          url: webhookUrl,
          include: ["summary", "extracted_variables", "fullConversation", "sentiment"],
          extracted_variables: extractionConfig
        }
      }
    });

    console.log(`[api/voice-agents/call] Omnidim Response:`, JSON.stringify(response, null, 2));

    return NextResponse.json({
      success: true,
      id: response.call_id,
      phoneNumber
    });
  } catch (err) {
    console.error("[api/voice-agents/[agentId]/call] Runtime error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to initiate test call via Omnidim" },
      { status: 500 },
    );
  }
}
