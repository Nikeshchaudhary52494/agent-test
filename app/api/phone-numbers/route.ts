import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { fetchPhoneNumbers } from "@/lib/omnidim/client";
import { mapOmnidimPhoneNumberToUi } from "@/lib/omnidim/phone-numbers";
import {
  getAccountAgentContext,
  resolveActiveAgentIds,
} from "@/lib/account/agent-context";

export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);

    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId, agentIds } = await getAccountAgentContext(supabase, user);
    const requestedAgentId = req.nextUrl.searchParams.get("agent_id");
    const activeAgentIds = resolveActiveAgentIds(agentIds, requestedAgentId);
    if (!activeAgentIds.length) {
      return NextResponse.json({ data: [] });
    }
    const { data: userPhoneNumbers, error: dbError } = await supabase
      .from("phone_numbers")
      .select("id, number");

    if (dbError) {
      console.error("[api/phone-numbers] Failed to fetch allowed numbers from DB:", dbError);
    }

    const normalize = (n: any) => String(n || "").replace(/[^\d+]/g, "");

    const allowedNumbers = new Set(userPhoneNumbers?.map((n: { number: string }) => normalize(n.number)) || []);
    const phoneIdToNumberMap = new Map(userPhoneNumbers?.map((n: { id: string, number: string }) => [n.id, normalize(n.number)]) || []);
    
    // Reverse map for metadata string searching
    const numberToIdMap = new Map(userPhoneNumbers?.map((n: { id: string, number: string }) => [normalize(n.number), n.id]) || []);
    const numberToMinutesMap = new Map<string, number>();

    // Fetch call durations from lead_activities
    const { data: usageData } = await supabase
      .from("lead_activities")
      .select("phone_number_id, duration_seconds, metadata")
      .eq("account_id", accountId);

    // To handle legacy calls with null phone_number_id, we'll cache campaign phone numbers
    const campaignToPhoneMap = new Map<string, string>();
    const { data: campaignPhones } = await supabase
      .from("campaigns")
      .select("id, phone_numbers(number)")
      .eq("account_id", accountId);
    
    campaignPhones?.forEach(c => {
      const phoneObj = c.phone_numbers as any;
      const num = Array.isArray(phoneObj) ? phoneObj[0]?.number : phoneObj?.number;
      if (c.id && num) {
        campaignToPhoneMap.set(c.id, normalize(num));
      }
    });

    usageData?.forEach((row) => {
      let number = row.phone_number_id ? phoneIdToNumberMap.get(row.phone_number_id) : null;
      
      // Fallback 1: check thinkly_campaign_id in metadata
      if (!number && row.metadata) {
        const campaignId = (row.metadata as any).thinkly_campaign_id;
        if (campaignId) {
          number = campaignToPhoneMap.get(campaignId);
        }
      }

      // Fallback 2: Aggressive string search in metadata for any account phone number
      if (!number && row.metadata) {
        const metaStr = JSON.stringify(row.metadata);
        for (const [normNum, id] of numberToIdMap.entries()) {
          if (normNum.length > 5 && metaStr.includes(normNum)) {
            number = normNum;
            break;
          }
        }
      }

      if (number) {
        const current = numberToMinutesMap.get(number) || 0;
        numberToMinutesMap.set(number, current + (row.duration_seconds || 0));
      }
    });

    const { data: voiceAgents } = await supabase
      .from("voice_agents")
      .select("id, omnidim_agent_id, name")
      .eq("account_id", accountId);

    const agentMap = new Map<string, { id: string; name: string }>();
    voiceAgents?.forEach((a) => {
      if (a.omnidim_agent_id && a.name) {
        agentMap.set(String(a.omnidim_agent_id), {
          id: String(a.id),
          name: a.name,
        });
      }
    });

    const numbers = await fetchPhoneNumbers();
    const data = numbers
      .map((n) => {
        const mapped = mapOmnidimPhoneNumberToUi(n, agentMap);
        if (mapped) {
          const normNumber = normalize(mapped.number);
          const totalSeconds = numberToMinutesMap.get(normNumber) || 0;
          mapped.monthlyMinutes = totalSeconds / 60;
        }
        return mapped;
      })
      .filter((number): number is NonNullable<typeof number> => number !== null)
      .filter((number) => allowedNumbers.has(normalize(number.number)));

    return NextResponse.json({ data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch phone numbers";
    const status =
      message === "Invalid agent_id for account" || message === "No account found" ? 400 : 500;
    console.error("[api/phone-numbers]", err);
    return NextResponse.json(
      { error: message, detail: String(err) },
      { status }
    );
  }
}
