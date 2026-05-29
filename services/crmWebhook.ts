import { SupabaseClient } from '@supabase/supabase-js';
import { decryptSecret, signPayload, encryptPayload } from '@/lib/crypto/webhookSecret';
import crypto from 'node:crypto';

export async function sendCrmWebhook(
  supabase: SupabaseClient,
  {
    account_id,
    omnidim_call_id,
    activity_id,
  }: {
    account_id: string;
    omnidim_call_id: string;
    activity_id: string;
  }
) {
  // 1. Fetch integration settings
  const { data: integration } = await supabase
    .from('integrations')
    .select('config')
    .eq('account_id', account_id)
    .eq('provider', 'crm_webhook')
    .eq('status', 'active')
    .maybeSingle();

  if (!integration) return;

  // Migration Helper: Support both old single-URL and new array structure
  let webhooks: any[] = integration.config?.webhooks || [];
  if (webhooks.length === 0 && integration.config?.webhook_url) {
    webhooks.push({
      id: 'legacy',
      url: integration.config.webhook_url,
      signing_secret: integration.config.signing_secret,
    });
  }

  if (webhooks.length === 0) return;

  // 2. Fetch the call data payload once
  const { data: activity } = await supabase.from('lead_activities').select('*').eq('id', activity_id).single();
  if (!activity) return;

  const { data: lead } = await supabase.from('leads').select('*').eq('id', activity.lead_id).single();
  if (!lead) return;

  const { data: contact } = await supabase.from('contacts').select('*').eq('id', lead.contact_id).single();
  if (!contact) return;

  // 3. Dispatch to each webhook
  for (const webhook of webhooks) {
    const { url: webhook_url, signing_secret: encryptedSecret } = webhook;

    if (!webhook_url || !webhook_url.startsWith('https://') || !encryptedSecret) {
      continue;
    }

    // A) Decrypt secret
    let rawSecret: string;
    try {
      rawSecret = decryptSecret(encryptedSecret);
    } catch (err) {
      console.error(`[crmWebhook] Error decrypting secret for ${webhook_url}:`, err);
      continue;
    }

    // B) Idempotency check for THIS specific URL
    const { data: existingDelivery } = await supabase
      .from('crm_webhook_deliveries')
      .select('status')
      .eq('account_id', account_id)
      .eq('call_id', omnidim_call_id)
      .eq('webhook_url', webhook_url)
      .maybeSingle();

    if (existingDelivery?.status === 'sent') continue;

    // C) Build Payload
    const payloadObject = {
      event_type: 'call.completed',
      event_id: crypto.randomUUID(),
      call_id: omnidim_call_id,
      sent_at: new Date().toISOString(),
      call: {
        direction: activity.direction,
        started_at: activity.started_at,
        ended_at: activity.ended_at,
        duration_seconds: activity.duration_seconds,
        outcome: activity.outcome,
        transcript: activity.transcript,
        recording_url: activity.recording_url,
      },
      lead: {
        lead_id: lead.id,
        contact_id: contact.id,
        phone: contact.phone,
        full_name: contact.full_name,
        email: contact.email,
        company: contact.company,
        store_id: (contact.metadata as any)?.store_id ?? null,
        agent_name: lead.agent_name,
      },
      analysis: {
         summary: activity.metadata?.insights?.summary || null,
         key_points: activity.metadata?.insights?.key_points || [],
         intent: activity.metadata?.insights?.intent || null,
         sentiment: activity.metadata?.insights?.sentiment || null,
         objections: activity.metadata?.insights?.objections || [],
         qualification_signals: activity.metadata?.insights?.qualification_signals || []
      }
    };

    // D) Sign & Encrypt
    const { iv, tag, ciphertext } = encryptPayload(payloadObject, rawSecret);
    const envelopeString = JSON.stringify({ version: '1.0', iv, tag, data: ciphertext });
    const signature = signPayload(envelopeString, rawSecret);

    // E) Delivery
    let attempts = 0;
    let status = 'failed';
    let responseCode = null;
    let responseBody = '';

    for (let i = 0; i < 2; i++) { // 1 retry
      attempts++;
      try {
        const res = await fetch(webhook_url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Thinkly-Event': 'call.completed',
            'X-Thinkly-Signature': signature,
            'X-Idempotency-Key': `call_${omnidim_call_id}`,
          },
          body: envelopeString,
        });
        responseCode = res.status;
        responseBody = (await res.text().catch(() => '')).slice(0, 500);
        if (res.ok) { status = 'sent'; break; }
        if (i === 0) await new Promise(r => setTimeout(r, 2000));
      } catch (err: any) {
        responseBody = String(err).slice(0, 500);
        if (i === 0) await new Promise(r => setTimeout(r, 2000));
      }
    }

    // F) Log Delivery
    const deliveryData = {
      account_id,
      call_id: omnidim_call_id,
      event_type: 'call.completed',
      webhook_url,
      request_payload: payloadObject,
      response_code: responseCode,
      response_body: responseBody,
      status,
      attempts,
      delivered_at: status === 'sent' ? new Date().toISOString() : null,
    };

    if (existingDelivery) {
      await supabase.from('crm_webhook_deliveries').update(deliveryData).match({ account_id, call_id: omnidim_call_id, webhook_url });
    } else {
      await supabase.from('crm_webhook_deliveries').insert(deliveryData);
    }
  }
}
