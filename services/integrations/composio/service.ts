import { composio } from "@/services/notifications/composioClient";
import { SupabaseClient } from "@supabase/supabase-js";

/**
 * services/integrations/composio/service.ts
 * 
 * Handles core logic for Composio-based integrations (Slack, Gmail, etc.)
 */

export async function initiateComposioAuth(
  accountId: string, 
  provider: string, 
  baseUrl: string
) {
  // Map 'slack' to 'slackbot' for a dedicated bot experience
  const composioToolkit = provider.toLowerCase() === "slack" ? "slackbot" : provider.toLowerCase();

  // 1. Find or create a USER-LEVEL auth config for this toolkit.
  const userConfigName = `thinkly-user-${composioToolkit}-config`;
  const authConfigs = await composio.authConfigs.list({ toolkit: composioToolkit });
  
  let authConfigId: string;
  const userConfig = authConfigs.items?.find((c: any) => c.name === userConfigName);

  if (userConfig) {
    authConfigId = userConfig.id;
  } else {
    // Create a new Composio-managed auth config exclusively for user connections
    const newConfig = await composio.authConfigs.create(composioToolkit.toUpperCase(), {
      name: userConfigName,
      type: "use_composio_managed_auth",
    });
    authConfigId = newConfig.id;
  }

  // 2. Clean up any zombie connections for this user and app in Composio
  try {
    const existingConnections = await composio.connectedAccounts.list({ 
      userIds: [accountId]
    });
    if (existingConnections && existingConnections.items) {
      const masterSenderId = process.env.COMPOSIO_GMAIL_SENDER_ID;
      for (const connItem of existingConnections.items) {
        const conn: any = connItem;
        // Never delete the master sender account
        if (conn.id === masterSenderId) {
          continue;
        }
        // Clean up if it matches our provider
        if (conn.enabled !== false && (!conn.toolkit || conn.toolkit.slug === composioToolkit)) {
          try {
            await composio.connectedAccounts.delete(conn.id);
          } catch (e) {
            console.warn(`[composio-service] Failed to delete zombie connection ${conn.id}:`, e);
          }
        }
      }
    }
  } catch (cleanupErr) {
    console.warn("[composio-service] Failed to list/cleanup existing connections:", cleanupErr);
  }

  // 3. Initiate a connection for this user using the auth config
  const connectionRequest = await composio.connectedAccounts.initiate(
    accountId, // userId in Composio terms
    authConfigId,
    {
      callbackUrl: `${baseUrl}/api/integrations/composio/callback?accountId=${accountId}&provider=${provider}`,
    }
  );

  return { redirectUrl: connectionRequest.redirectUrl };
}

export async function handleComposioCallback(
  supabase: SupabaseClient,
  accountId: string,
  provider: string,
  connectedAccountId: string | null
) {
  // If Composio didn't give us the ID in params, try to list it
  let finalConnectedAccountId = connectedAccountId;
  if (!finalConnectedAccountId) {
    const client = (composio as any).client || composio;
    const response = await client.connectedAccounts.list({ 
      userId: accountId, 
      appNames: [provider] 
    });
    
    const latest = response.items.sort((a: any, b: any) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0];

    if (latest && latest.status === 'ACTIVE') {
      finalConnectedAccountId = latest.id;
    }
  }

  if (finalConnectedAccountId) {
    // Upsert into our notification_connections table
    const { error: upsertError } = await supabase
      .from("notification_connections")
      .upsert({
        account_id: accountId,
        provider: provider,
        composio_user_id: accountId,
        connected_account_id: finalConnectedAccountId,
        status: "active",
        updated_at: new Date().toISOString()
      }, { onConflict: 'account_id, provider' });

    if (upsertError) {
      throw new Error(`DB Upsert Error: ${upsertError.message}`);
    }
    
    return { success: true, connectedAccountId: finalConnectedAccountId };
  } else {
    throw new Error("Failed to resolve finalConnectedAccountId");
  }
}

export async function disconnectComposio(
  supabase: SupabaseClient,
  accountId: string,
  provider: string
) {
  const { error: connError } = await supabase
    .from("notification_connections")
    .delete()
    .eq("account_id", accountId)
    .eq("provider", provider.toLowerCase());

  if (connError) {
    throw new Error(`Failed to delete connection: ${connError.message}`);
  }

  return { success: true };
}
