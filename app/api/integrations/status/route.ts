import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { INTEGRATIONS } from "@/lib/constants";

export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);

    // Fetch notification-based integrations (Slack, Email)
    const { data: connections } = await supabase
      .from("notification_connections")
      .select("*")
      .eq("account_id", accountId);

    // Fetch integrations-table based integrations (CRM Webhook, etc.)
    const { data: integrationRows } = await supabase
      .from("integrations")
      .select("provider, status, config")
      .eq("account_id", accountId);

    console.log(`[api/integrations/status] Account: ${accountId}, Found ${connections?.length || 0} connections, ${integrationRows?.length || 0} integrations`);

    // Map existing integrations with real data
    const enrichedIntegrations = INTEGRATIONS.map(integration => {
      try {
        const providerKey = integration.name.toLowerCase().replace(/ /g, "_");

        // crm_webhook lives in the integrations table
        if (providerKey === "crm_webhook") {
          const row = integrationRows?.find(r => r.provider === "crm_webhook");
          const isActive = row?.status === "active";
          
          // Check if configured: either has legacy webhook_url OR has at least one webhook in the new array
          const hasWebhooks = (row?.config?.webhooks && row.config.webhooks.length > 0) || !!row?.config?.webhook_url;

          return {
            ...integration,
            connected: isActive,
            configured: isActive && hasWebhooks,
            config: row?.config || {},
          };
        }

        // All others use notification_connections
        const connection = connections?.find(c => c.provider.toLowerCase() === integration.name.toLowerCase());
        const isConnected = !!connection && connection.status === "active";
        const config = connection?.config || {};
        const isConfigured = isConnected && (
          (integration.name.toLowerCase() === "slack" && !!config.channel_id) ||
          (integration.name.toLowerCase() === "email" && !!config.email && config.email.trim() !== "")
        );

        if (connection) {
          console.log(`[api/integrations/status] ✅ Matched ${integration.name} (ID: ${connection.id})`);
        }

        return {
          ...integration,
          connected: isConnected,
          configured: !!isConfigured,
          config,
        };
      } catch (mapErr: any) {
        console.error(`[api/integrations/status] Error mapping ${integration.name}:`, mapErr.message);
        return { ...integration, connected: false, configured: false };
      }
    });

    return NextResponse.json({ integrations: enrichedIntegrations });

  } catch (err: any) {
    console.error("[api/integrations/status]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
