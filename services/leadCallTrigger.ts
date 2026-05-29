/**
 * services/leadCallTrigger.ts
 *
 * Pushes a single lead into the account's pre-configured Omnidim Dynamic Campaign
 * via the add_contact API. Omnidim handles dialing, operating hours, and retries
 * natively — no time-window check needed here.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { addContactToDynamicCampaign, createBulkCall, fetchPhoneNumbers } from "@/lib/omnidim/client";

export async function triggerSingleLead(
  serviceClient: SupabaseClient,
  campaignLeadId: string,
  leadId: string,
  campaign: {
    id: string;
    omnidim_bulk_id: string;
    account_id?: string | null;
  }
): Promise<void> {
  // ── 1. Fetch variables from campaign_lead row ──────────────────────────────
  const { data: cl, error: clErr } = await serviceClient
    .from("campaign_leads")
    .select("variables, activity_id, retry_count")
    .eq("id", campaignLeadId)
    .single();

  if (clErr || !cl) {
    console.error(`[leadCallTrigger] Could not fetch campaign_lead ${campaignLeadId}:`, clErr);
    return;
  }

  const vars = (cl.variables ?? {}) as Record<string, any>;
  const { phone_number, internal_lead_id, source, is_live_call, ...custom_variables } = vars;

  if (!phone_number) {
    console.error(`[leadCallTrigger] campaign_lead ${campaignLeadId} has no phone_number in variables`);
    return;
  }

  // ── 2. Lazy Creation or Push Contact ───────────────────────────────────────
  try {
    let activeOmnidimId = campaign.omnidim_bulk_id;

    if (!activeOmnidimId) {
      const { data: dbCampaign } = await serviceClient
        .from("campaigns")
        .select("omnidim_bulk_id")
        .eq("id", campaign.id)
        .maybeSingle();

      if (dbCampaign?.omnidim_bulk_id) {
        activeOmnidimId = dbCampaign.omnidim_bulk_id;
      }
    }

    if (!activeOmnidimId) {
      console.log(`[leadCallTrigger] Campaign ${campaign.id} has no omnidim_bulk_id. Performing Lazy Creation...`);

      // Fetch full campaign config for OMNIDIM creation
      const { data: fullCampaign, error: campErr } = await serviceClient
        .from("campaigns")
        .select("*")
        .eq("id", campaign.id)
        .single();

      if (campErr || !fullCampaign) {
        throw new Error(`Failed to fetch campaign config for lazy creation: ${campErr?.message}`);
      }

      // Determine the phone number to use (Rotation Logic)
      const pool = Array.isArray(fullCampaign.outbound_numbers) && fullCampaign.outbound_numbers.length > 0
        ? fullCampaign.outbound_numbers
        : [fullCampaign.omnidim_phone_id];

      const callsPer = Number(fullCampaign.calls_per_number || 1);
      const leadsCalled = Number(fullCampaign.leads_called || 0);

      // Simple rotation: floor(total_calls / rotation_size) % pool_length
      const phoneIndex = Math.floor(leadsCalled / callsPer) % pool.length;
      const selectedPhoneId = Number(pool[phoneIndex]);

      console.log(`[leadCallTrigger] Rotating pool: [${pool.join(", ")}], callsPer=${callsPer}, leadsCalled=${leadsCalled} -> Using Phone ID: ${selectedPhoneId}`);

      // Create the campaign with THIS lead as the first contact
      const omniRes = await createBulkCall({
        name: fullCampaign.name,
        agent_id: Number(fullCampaign.omnidim_agent_id),
        phone_number_id: selectedPhoneId,
        contact_list: [
          {
            phone_number: phone_number,
            internal_lead_id: campaignLeadId,
            ...custom_variables
          }
        ],
        concurrent_call_limit: fullCampaign.concurrency_limit || 1,
        is_scheduled: false,
        timezone: fullCampaign.timezone || "UTC",
        enabled_reschedule_call: fullCampaign.reschedule_enabled || false,
        retry_config: {
          auto_retry: fullCampaign.auto_retry || false,
          auto_retry_schedule: (fullCampaign.auto_retry_schedule as any) || "immediately",
          retry_limit: fullCampaign.retry_limit || 1
        },
        is_dynamic: true,
        is_webhook: true,
        campaign_type: "DYNAMIC",
        type: "DYNAMIC",
        is_api_driven: true,
        is_dynamic_campaign: true
      });

      activeOmnidimId = String(omniRes.id);
      console.log(`[leadCallTrigger] Lazy Creation successful. Omnidim Bulk ID: ${activeOmnidimId}`);

      // Save the ID back to the campaign record
      await serviceClient
        .from("campaigns")
        .update({ omnidim_bulk_id: activeOmnidimId })
        .eq("id", campaign.id);

      // Keep track of the selected UUID for activity logging
      const { data: selectedPhone } = await serviceClient
        .from("phone_numbers")
        .select("id")
        .eq("account_id", fullCampaign.account_id)
        .eq("number", (await fetchPhoneNumbers()).find(p => Number(p.id) === selectedPhoneId)?.phone_number) // This is a bit slow but safe
        .single();

      (campaign as any).selected_phone_uuid = selectedPhone?.id;
    } else {
      // Standard path: Campaign already exists, just add the contact
      // We need to resolve which number this campaign uses
      const { data: fullCampaign } = await serviceClient
        .from("campaigns")
        .select("phone_number_id, outbound_numbers, omnidim_phone_id, leads_called, calls_per_number")
        .eq("id", campaign.id)
        .single();

      if (fullCampaign) {
        const pool = Array.isArray(fullCampaign.outbound_numbers) && fullCampaign.outbound_numbers.length > 0
          ? fullCampaign.outbound_numbers
          : [fullCampaign.omnidim_phone_id];

        const callsPer = Number(fullCampaign.calls_per_number || 1);
        const leadsCalled = Number(fullCampaign.leads_called || 0);
        const phoneIndex = Math.floor(leadsCalled / callsPer) % pool.length;
        const selectedOmnidimId = Number(pool[phoneIndex]);

        // Find UUID for this Omnidim ID
        const { data: phones } = await serviceClient.from("phone_numbers").select("id, number").eq("account_id", campaign.account_id);
        const omniPhones = await fetchPhoneNumbers();
        const targetNumber = omniPhones.find(p => Number(p.id) === selectedOmnidimId)?.phone_number;

        (campaign as any).selected_phone_uuid = phones?.find(p => p.number === targetNumber)?.id || fullCampaign.phone_number_id;
      }
      const result = await addContactToDynamicCampaign(activeOmnidimId, {
        to_number: phone_number,
        custom_variables: {
          ...(custom_variables as Record<string, string>),
          internal_lead_id: campaignLeadId,
          thinkly_campaign_id: campaign.id,
        },
        metadata: {
          internal_lead_id: campaignLeadId,
          thinkly_campaign_id: campaign.id,
        },
      });

      console.log(
        `[leadCallTrigger] Contact pushed to existing Omnidim campaign ${activeOmnidimId} ` +
        `— line_id=${result.line_id} status=${result.campaign_status}`
      );
    }

    // ── 3. Ensure Activity exists and Success → mark as calling ────────────────
    let activityId = cl.activity_id;

    if (!activityId) {
      const { data: newActivity } = await serviceClient
        .from("lead_activities")
        .insert({
          account_id: campaign.account_id || (await serviceClient.from("campaigns").select("account_id").eq("id", campaign.id).single()).data?.account_id,
          lead_id: leadId,
          stage: "call",
          event_type: "call_initiated",
          status: "calling",
          phone_number_id: (campaign as any).selected_phone_uuid || (await serviceClient.from("campaigns").select("phone_number_id").eq("id", campaign.id).single()).data?.phone_number_id,
          direction: "outbound",
          started_at: new Date().toISOString(),
          metadata: {
            omnidim_campaign_id: activeOmnidimId,
            thinkly_campaign_id: campaign.id,
            internal_lead_id: campaignLeadId,
            source: source || "api",
            is_live_call: is_live_call ?? true
          }
        })
        .select("id")
        .single();

      activityId = newActivity?.id;
    } else {
      await serviceClient
        .from("lead_activities")
        .update({
          status: "calling",
          started_at: new Date().toISOString()
        })
        .eq("id", activityId);
    }

    const { error: clUpdateErr } = await serviceClient
      .from("campaign_leads")
      .update({
        status: "calling",
        activity_id: activityId
      })
      .eq("id", campaignLeadId);

    if (clUpdateErr) {
      console.error(`[leadCallTrigger] DB Update Error on campaign_leads:`, clUpdateErr);
    }

    await serviceClient
      .from("leads")
      .update({ status: "calling" })
      .eq("id", leadId);

  } catch (err) {
    // ── 4. Failure → mark as failed or retry_pending ────────────────────────
    console.error(`[leadCallTrigger] addContact failed for campaignLead=${campaignLeadId}:`, err);

    const currentRetryCount = cl.retry_count || 0;

    // Check if error is a client error (4xx) which shouldn't be retried
    // Since addContactToDynamicCampaign might throw an Error with status, we try to parse it.
    // As a safe default, we retry up to 3 times for any failure.

    //internal failure of our platform - couldn't push to omnidim at all, max we retry 3 times to push to omnidim - status is set to retry_pending
    if (currentRetryCount < 2) {
      console.log(`[leadCallTrigger] Retrying... (${currentRetryCount + 2}/3 attempts) for campaignLead=${campaignLeadId}`);
      await serviceClient
        .from("campaign_leads")
        .update({ status: "retry_pending", retry_count: currentRetryCount + 1 })
        .eq("id", campaignLeadId);

      // Keep lead in 'pending' or update to some intermediate state
      await serviceClient
        .from("leads")
        .update({ status: "pending" })
        .eq("id", leadId);

      // Update activity to retry_pending and log the error
      await serviceClient
        .from("lead_activities")
        .update({ status: "failed", error: String(err) }) // or 'queued' since it will retry, but let's map 'retry_pending' to 'failed' temporarily as activity_status doesn't have 'retry_pending'
        .eq("id", cl.activity_id);
    } else {
      console.log(`[leadCallTrigger] Max retries reached (3 attempts). Marking failed for campaignLead=${campaignLeadId}`);
      await serviceClient
        .from("campaign_leads")
        .update({ status: "failed", error_message: String(err) })
        .eq("id", campaignLeadId);

      await serviceClient
        .from("leads")
        .update({ status: "failed" })
        .eq("id", leadId);

      // Update activity to failed permanently
      await serviceClient
        .from("lead_activities")
        .update({ status: "failed", error: String(err) })
        .eq("id", cl.activity_id);
    }
  }
}
