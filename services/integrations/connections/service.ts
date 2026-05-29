import { SupabaseClient } from "@supabase/supabase-js";

/**
 * services/integrations/connections/service.ts
 * 
 * Handles logic for generic and notification-based connections.
 */

export async function updateConnectionConfig(
  supabase: SupabaseClient,
  accountId: string,
  provider: string,
  config: any
) {
  const { data: existing } = await supabase
    .from("notification_connections")
    .select("id")
    .eq("account_id", accountId)
    .eq("provider", provider.toLowerCase())
    .single();

  let data, error;
  if (existing) {
    // Update connection config
    const updateResult = await supabase
      .from("notification_connections")
      .update({ config, updated_at: new Date().toISOString(), status: "active" })
      .eq("id", existing.id)
      .select()
      .single();
    data = updateResult.data;
    error = updateResult.error;
  } else {
    // Insert new generic connection
    const insertResult = await supabase
      .from("notification_connections")
      .insert({
        account_id: accountId,
        provider: provider.toLowerCase(),
        config,
        composio_user_id: "N/A",
        connected_account_id: "N/A",
        status: "active"
      })
      .select()
      .single();
    data = insertResult.data;
    error = insertResult.error;
  }

  if (error) {
    throw error;
  }

  return { connection: data };
}
