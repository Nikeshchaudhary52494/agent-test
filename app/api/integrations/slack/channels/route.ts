import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { composio } from "@/services/notifications/composioClient";

export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);

    // Get the connected account for slack
    const { data: connection } = await supabase
      .from("notification_connections")
      .select("*")
      .eq("account_id", accountId)
      .eq("provider", "slack")
      .eq("status", "active")
      .single();

    if (!connection) {
      return NextResponse.json({ error: "Slack not connected" }, { status: 404 });
    }

    // List channels via Composio direct tool execution
    // SLACK_LIST_ALL_CHANNELS defaults to limit=1 in some schemas, so we explicitly set it.
    const result: any = await composio.tools.execute("SLACK_LIST_ALL_CHANNELS", {
      userId: connection.composio_user_id || accountId,
      connectedAccountId: connection.connected_account_id,
      dangerouslySkipVersionCheck: true,
      arguments: {
        limit: 100,
        types: "public_channel,private_channel"
      }
    });

    console.log("[api/integrations/slack/channels] Executed tool, successful:", result.successful, "success:", result.success);

    if (result.successful === false && result.success === false) {
      console.error("[api/integrations/slack/channels] Tool execution error:", result.error);
      throw new Error(result.error || "Failed to fetch Slack channels");
    }

    // Standard Slack channels format in Composio execute results:
    // Some return result.data.channels, some return result.response.data.channels
    const rawData = result.data || {};
    const channelsList = Array.isArray(rawData.channels) ? rawData.channels : 
                        Array.isArray(result.channels) ? result.channels : [];
    
    // Map to { id, name }
    const channels = channelsList.map((c: any) => ({
      id: c.id,
      name: c.name || c.id
    }));

    return NextResponse.json({ channels });

  } catch (err: any) {
    console.warn("[api/integrations/slack/channels] Failed to fetch channels:", err.message);
    // Return empty list instead of 500 to keep UI stable
    return NextResponse.json({ channels: [] });
  }
}
