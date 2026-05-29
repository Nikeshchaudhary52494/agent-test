/**
 * POST /api/integrations/crm-webhook/test
 *
 * Sends a synthetic `call.completed` test event to a specific CRM webhook 
 * — fully signed and encrypted, identical to a real event.
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { decryptSecret, signPayload, encryptPayload } from "@/lib/crypto/webhookSecret";

export async function POST(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    const body = await req.json();
    const { id: webhookId } = body;

    // 1. Fetch integration config
    const { data: integration } = await supabase
      .from("integrations")
      .select("config")
      .eq("account_id", accountId)
      .eq("provider", "crm_webhook")
      .eq("status", "active")
      .maybeSingle();

    if (!integration) {
      return NextResponse.json({ error: "No active CRM webhook integration found." }, { status: 400 });
    }

    // Support both new array structure and legacy single URL
    let webhook: any = null;
    const webhooks = integration.config.webhooks || [];
    
    if (webhookId) {
      webhook = webhooks.find((w: any) => w.id === webhookId);
    } else if (integration.config.webhook_url) {
      webhook = {
        url: integration.config.webhook_url,
        signing_secret: integration.config.signing_secret
      };
    } else if (webhooks.length > 0) {
      webhook = webhooks[0];
    }

    if (!webhook || !webhook.url) {
      return NextResponse.json({ error: "Webhook endpoint not found." }, { status: 400 });
    }

    const { url: webhook_url, signing_secret: encryptedSecret } = webhook;

    if (!encryptedSecret) {
      return NextResponse.json({ error: "Signing secret is missing." }, { status: 400 });
    }

    // 2. Decrypt secret
    let rawSecret: string;
    try {
      rawSecret = decryptSecret(encryptedSecret);
    } catch {
      return NextResponse.json({ error: "Failed to decrypt secret." }, { status: 500 });
    }

    // 3. Build a realistic mock payload
    const testCallId = crypto.randomUUID();
    const payloadObject = {
      event_type: "call.completed",
      event_id: crypto.randomUUID(),
      call_id: testCallId,
      sent_at: new Date().toISOString(),
      test: true,
      call: {
        direction: "outbound",
        duration_seconds: 147,
        outcome: "completed",
        transcript: "Agent: Hello! Customer: Hi there.",
        recording_url: null,
      },
      lead: {
        phone: "+919876543210",
        full_name: "Test User",
        agent_name: "Thinkly Voice Agent",
      }
    };

    // 4. Encrypt & sign
    const { iv, tag, ciphertext } = encryptPayload(payloadObject, rawSecret);
    const envelope = { version: "1.0", iv, tag, data: ciphertext };
    const envelopeString = JSON.stringify(envelope);
    const signature = signPayload(envelopeString, rawSecret);

    // 5. POST to client's webhook
    let responseStatus: number | null = null;
    let responseBody = "";

    try {
      const res = await fetch(webhook_url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Thinkly-Event": "call.completed",
          "X-Thinkly-Signature": signature,
          "X-Idempotency-Key": `test_${testCallId}`,
        },
        body: envelopeString
      });

      responseStatus = res.status;
      responseBody = (await res.text().catch(() => "")).slice(0, 1000);
    } catch (err: any) {
      responseBody = String(err).slice(0, 500);
    }

    return NextResponse.json({
      success: responseStatus !== null && responseStatus >= 200 && responseStatus < 300,
      response_status: responseStatus,
      response_body: responseBody
    });
  } catch (err) {
    console.error("[api/integrations/crm-webhook/test] error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
