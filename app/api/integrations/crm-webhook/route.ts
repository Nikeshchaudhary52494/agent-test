/**
 * /api/integrations/crm-webhook
 *
 * Manages CRM Webhook integrations for an account.
 * Supports multiple endpoints in a list.
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { encryptSecret } from "@/lib/crypto/webhookSecret";
import crypto from "node:crypto";

function generateRawSecret(): string {
  return crypto.randomBytes(32).toString("hex");
}

function validateWebhookUrl(url: string): string | null {
  if (!url) return "URL is required.";
  if (!url.startsWith("https://")) return "URL must use HTTPS.";
  try {
    new URL(url);
  } catch {
    return "Not a valid URL.";
  }
  return null;
}

/**
 * Migration helper: If the config is old (single URL), convert to array
 */
function migrateConfig(config: any) {
  if (config?.webhooks) return config; // Already migrated

  const webhooks = [];
  if (config?.webhook_url) {
    webhooks.push({
      id: "legacy-primary",
      name: "Default Webhook",
      url: config.webhook_url,
      signing_secret: config.signing_secret,
      enabled_at: config.enabled_at || new Date().toISOString()
    });
  }
  return { ...config, webhooks };
}

// ── POST: Add or Update a Webhook ──────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    const body = await req.json();
    const { url, name, id } = body; // 'id' present if editing

    const urlError = validateWebhookUrl(url);
    if (urlError) return NextResponse.json({ error: urlError }, { status: 400 });

    // Fetch existing
    const { data: existing } = await supabase
      .from("integrations")
      .select("config")
      .eq("account_id", accountId)
      .eq("provider", "crm_webhook")
      .maybeSingle();

    let config = migrateConfig(existing?.config || {});
    let rawSecret: string | null = null;
    let encryptedSecret: string | null = null;

    if (id) {
      // EDIT existing
      const idx = config.webhooks.findIndex((w: any) => w.id === id);
      if (idx === -1) return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
      
      config.webhooks[idx].url = url;
      config.webhooks[idx].name = name || config.webhooks[idx].name;
      config.webhooks[idx].updated_at = new Date().toISOString();
    } else {
      // ADD new
      rawSecret = generateRawSecret();
      encryptedSecret = encryptSecret(rawSecret);
      
      config.webhooks.push({
        id: crypto.randomUUID(),
        name: name || "New Webhook",
        url: url,
        signing_secret: encryptedSecret,
        enabled_at: new Date().toISOString()
      });
    }

    // Upsert
    const { error: upsertError } = await supabase
      .from("integrations")
      .upsert({
        account_id: accountId,
        provider: "crm_webhook",
        status: "active",
        config
      }, { onConflict: "account_id,provider" });

    if (upsertError) throw new Error(upsertError.message);

    return NextResponse.json({
      success: true,
      signing_secret: rawSecret, // Only returned for new additions
      message: rawSecret ? "Save this secret now." : "Webhook updated."
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ── DELETE: Remove a Webhook ──────────────────────────────────────────────────
export async function DELETE(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { accountId } = await getAccountAgentContext(supabase, user);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    const { data: existing } = await supabase
      .from("integrations")
      .select("config")
      .eq("account_id", accountId)
      .eq("provider", "crm_webhook")
      .maybeSingle();

    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const config = migrateConfig(existing.config);
    config.webhooks = config.webhooks.filter((w: any) => w.id !== id);

    // If no webhooks left, we could mark integration as inactive
    const status = config.webhooks.length === 0 ? "inactive" : "active";

    await supabase
      .from("integrations")
      .update({ config, status })
      .eq("account_id", accountId)
      .eq("provider", "crm_webhook");

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ── PATCH: Regenerate Secret ──────────────────────────────────────────────────
export async function PATCH(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { accountId } = await getAccountAgentContext(supabase, user);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    const { data: existing } = await supabase
      .from("integrations")
      .select("config")
      .eq("account_id", accountId)
      .eq("provider", "crm_webhook")
      .maybeSingle();

    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const config = migrateConfig(existing.config);
    const idx = config.webhooks.findIndex((w: any) => w.id === id);
    if (idx === -1) return NextResponse.json({ error: "Webhook not found" }, { status: 404 });

    const rawSecret = generateRawSecret();
    config.webhooks[idx].signing_secret = encryptSecret(rawSecret);
    config.webhooks[idx].rotated_at = new Date().toISOString();

    await supabase
      .from("integrations")
      .update({ config })
      .eq("account_id", accountId)
      .eq("provider", "crm_webhook");

    return NextResponse.json({
      success: true,
      signing_secret: rawSecret,
      message: "New secret generated. Old one is invalid."
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
