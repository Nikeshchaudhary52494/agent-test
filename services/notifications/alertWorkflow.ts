import { createServiceClient } from "@/lib/supabase/server";
import { composio } from "./composioClient";
import { formatSlackMessage, formatEmailMessage } from "./messages";
import type { BalanceAlertType } from "@/lib/types";

type AlertPayload = Record<string, unknown>;

type NotificationConnection = {
  provider: string;
  config?: {
    email?: string;
    channel_id?: string;
  };
  connected_account_id?: string;
  composio_user_id?: string;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function getErrorDebug(error: unknown): string {
  if (error && typeof error === "object") {
    return JSON.stringify(error, Object.getOwnPropertyNames(error));
  }
  return String(error);
}

function getResultErrorMessage(result: unknown): string | null {
  const res = result as Record<string, unknown> | null;
  if (!res) return null;
  if (typeof res.error === "string" && res.error) return res.error;
  const nestedError = (res.data as Record<string, unknown> | undefined)?.error;
  if (typeof nestedError === "string" && nestedError) return nestedError;
  return null;
}

export async function triggerAlertWorkflow(account_id: string, alert_type: BalanceAlertType, payload: AlertPayload) {
  const supabase = createServiceClient();

  // 1. Fetch all active connections for this account
  const { data: connections, error: connError } = await supabase
    .from("notification_connections")
    .select("*")
    .eq("account_id", account_id)
    .eq("status", "active");

  if (connError) {
    console.error("[Notification] Error fetching notification connections:", connError.message);
    return;
  }

  if (!connections || connections.length === 0) {
    return;
  }

  // 2. Iterate through each active connection
  for (const connection of connections) {
    if (["slack", "email"].includes(connection.provider)) {
      await deliverAlert(supabase, account_id, alert_type, payload, connection);
    }
  }
}

function parseRecipientEmails(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  return raw
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
}

function isComposioResultFailure(result: unknown): boolean {
  const res = result as Record<string, unknown> | null;
  if (!res) return true;
  if (res.success === false || res.successful === false) return true;
  if (res.error) return true;

  const statusCode =
    (res.status_code as number | undefined) ??
    ((res.data as Record<string, unknown> | undefined)?.status_code as number | undefined) ??
    ((res.response as Record<string, unknown> | undefined)?.status as number | undefined) ??
    ((res.response as Record<string, unknown> | undefined)?.statusCode as number | undefined);

  return typeof statusCode === "number" && statusCode >= 400;
}

/**
 * fetchAlertContext
 * Resolves branding and pre-formats messages for all channels.
 */
async function fetchAlertContext(
  supabase: ReturnType<typeof createServiceClient>,
  account_id: string,
  alert_type: BalanceAlertType,
  payload: AlertPayload
) {
  const { data: accountData } = await supabase
    .from("accounts")
    .select("name")
    .eq("id", account_id)
    .single();

  const accountName = accountData?.name;
  const slackMessage = formatSlackMessage(alert_type, account_id, payload, accountName);
  const emailBody = formatEmailMessage(alert_type, account_id, payload, accountName);

  return { accountName, slackMessage, emailBody };
}

/**
 * deliverToDestination
 * Handles the end-to-end delivery of a single message to a single destination.
 */
async function deliverToDestination({
  supabase,
  account_id,
  alert_type,
  provider,
  destination,
  slackMessage,
  emailBody,
  senderAccountId,
  executionUserId,
  isMasterSender
}: {
  supabase: ReturnType<typeof createServiceClient>;
  account_id: string;
  alert_type: BalanceAlertType;
  provider: string;
  destination: string;
  slackMessage: string;
  emailBody: string;
  senderAccountId?: string;
  executionUserId?: string;
  isMasterSender: boolean;
}) {
  // 1. Create initial delivery log
  const { data: delivery, error: logError } = await supabase
    .from("notification_deliveries")
    .insert({
      account_id,
      alert_type,
      channel_type: provider,
      destination,
      status: "pending"
    })
    .select("id")
    .single();

  if (logError || !delivery) {
    console.error(`[Notification] Failed to create delivery log for ${provider} destination=${destination}:`, logError?.message);
    return;
  }

  const deliveryId = delivery.id;

  // 2. Pre-execution safety check for Master User
  if (isMasterSender && !executionUserId) {
    console.error("[Notification] COMPOSIO_MASTER_USER_ID is missing; failing Master Sender delivery.");
    await supabase
      .from("notification_deliveries")
      .update({ status: "failed", error: "COMPOSIO_MASTER_USER_ID environment variable is not defined" })
      .eq("id", deliveryId);
    return;
  }

  try {
    const action = provider === "slack" ? "SLACKBOT_CHAT_POST_MESSAGE" : "GMAIL_SEND_EMAIL";
    const alertTitle = `Thinkly Alert: ${alert_type.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}`;

    const args = provider === "slack"
      ? {
        channel: destination,
        text: slackMessage,
        username: "Thinkly",
        icon_url: "https://cdn-icons-png.flaticon.com/512/4712/4712010.png"
      }
      : {
        recipient_email: destination,
        subject: alertTitle,
        body: emailBody,
        is_html: true,
      };

    const timeout = (ms: number) => new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), ms));

    const result = await Promise.race([
      composio.tools.execute(action as Parameters<typeof composio.tools.execute>[0], {
        userId: executionUserId!,
        connectedAccountId: senderAccountId,
        // Bypasses Composio SDK version validation to prevent runtime errors during tool execution
        dangerouslySkipVersionCheck: true,
        arguments: args,
      }),
      timeout(10000),
    ]);

    if (isComposioResultFailure(result)) {
      console.error(`[Notification] Composio execution failed. Raw result:`, JSON.stringify(result));
      throw new Error(getResultErrorMessage(result) || "Composio tool execution failed");
    }

    await supabase
      .from("notification_deliveries")
      .update({ status: "sent", metadata: result })
      .eq("id", deliveryId);

  } catch (error: unknown) {
    console.error(`[Notification] ${provider} delivery failure for destination=${destination}:`, getErrorMessage(error));
    await supabase
      .from("notification_deliveries")
      .update({ status: "failed", error: getErrorMessage(error) })
      .eq("id", deliveryId);
  }
}

/**
 * deliverAlert
 * 
 * Generic delivery handler for multi-channel Thinkly notifications.
 */
async function deliverAlert(
  supabase: ReturnType<typeof createServiceClient>,
  account_id: string,
  alert_type: BalanceAlertType,
  payload: AlertPayload,
  connection: NotificationConnection
) {
  const provider = connection.provider;
  const config = connection.config || {};

  // 1. Validate channel configuration
  if (provider === "slack" && !config.channel_id) {
    console.error(`[Notification] Missing channel_id for Slack connection in account ${account_id}`);
    return;
  }

  const rawDestinations = provider === "email"
    ? parseRecipientEmails(config.email)
    : [config.channel_id!];

  if (rawDestinations.length === 0) {
    console.error(`[Notification] No destinations configured for ${provider}`);
    return;
  }

  let destinations = rawDestinations;

  // 1.5 Defense-in-depth: Filter to only verified emails if provider is email
  if (provider === "email") {
    const { data: verifiedRecords, error: verifyError } = await supabase
      .from("email_verifications")
      .select("email")
      .eq("account_id", account_id)
      .in("email", rawDestinations)
      .not("used_at", "is", null);

    if (verifyError) {
      console.error(`[Notification] Error checking verified emails for account ${account_id}:`, verifyError.message);
      // In case of DB error, we fail safe and send to nothing rather than unverified
      destinations = [];
    } else {
      const verifiedEmails = new Set(verifiedRecords?.map(r => r.email) || []);
      destinations = rawDestinations.filter(email => verifiedEmails.has(email));
    }

    if (destinations.length === 0) {
      console.warn(`[Notification] All configured emails for account ${account_id} are unverified. Skipping delivery.`);
      return;
    }
  }

  // 2. Resolve context (Account branding and message formatting)
  const { slackMessage, emailBody } = await fetchAlertContext(supabase, account_id, alert_type, payload);

  // 3. Determine sender identity
  let senderAccountId = connection.connected_account_id;
  let isMasterSender = false;

  if (provider === "email" && process.env.COMPOSIO_GMAIL_SENDER_ID) {
    senderAccountId = process.env.COMPOSIO_GMAIL_SENDER_ID;
    isMasterSender = true;
  }

  const executionUserId = isMasterSender ? process.env.COMPOSIO_MASTER_USER_ID : connection.composio_user_id;

  // 4. Dispatch to each destination
  for (const destination of destinations) {
    await deliverToDestination({
      supabase,
      account_id,
      alert_type,
      provider,
      destination,
      slackMessage,
      emailBody,
      senderAccountId,
      executionUserId,
      isMasterSender
    });
  }
}
