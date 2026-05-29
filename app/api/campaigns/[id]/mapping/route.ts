import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { normalizePhone } from "@/lib/omnidim/mapper";

/**
 * POST /api/campaigns/[id]/mapping
 * Processes the column mapping and persists leads to the database.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: campaignId } = await params;
    const { accountId } = await getAccountAgentContext(supabase, user);
    const body = await req.json();

    const { mapping, csvData } = body as { 
      mapping: Record<string, string>, 
      csvData: any[] 
    };

    // 1. Validate that phone_number is mapped
    const phoneColumn = mapping["phone_number"];
    if (!phoneColumn) {
      return NextResponse.json({ error: "Mapping must include 'phone_number'" }, { status: 400 });
    }

    // 2. Deduplicate and normalize
    const seenPhones = new Set<string>();
    const uniqueRows: any[] = [];

    for (const row of csvData) {
      const rawPhone = row[phoneColumn];
      if (!rawPhone) continue;

      const normalizedPhone = normalizePhone(String(rawPhone));
      if (seenPhones.has(normalizedPhone)) continue;

      seenPhones.add(normalizedPhone);
      uniqueRows.push({
        ...row,
        _normalized_phone: normalizedPhone
      });
    }

    if (uniqueRows.length === 0) {
      return NextResponse.json({ error: "No valid leads found in CSV" }, { status: 400 });
    }
    
    console.log(`[api/campaigns/mapping] Processed ${uniqueRows.length} unique rows from ${csvData.length} CSV rows. phoneColumn='${phoneColumn}'`);

    // 3. Verify campaign exists and belongs to account
    const { data: campaign, error: campaignError } = await supabase
      .from("campaigns")
      .select("id, status")
      .eq("id", campaignId)
      .eq("account_id", accountId)
      .single();

    if (campaignError || !campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    // 4. Process in batches to avoid overwhelming Supabase/Next.js
    const BATCH_SIZE = 100;
    let importedCount = 0;
    const allInsertedLeads: any[] = [];

    for (let i = 0; i < uniqueRows.length; i += BATCH_SIZE) {
      const batch = uniqueRows.slice(i, i + BATCH_SIZE);

      // A) Upsert Contacts
      const contactInserts = batch.map(row => {
        const customerNameCol = mapping["customer_name"];
        const contact: any = {
          account_id: accountId,
          phone: row._normalized_phone,
          full_name: customerNameCol ? (row[customerNameCol] || "Unknown") : "Unknown",
          sources: ['csv'],
          updated_at: new Date().toISOString()
        };

        // Add other mapped fields to metadata
        const metadata: any = {};
        for (const [csvCol, dbCol] of Object.entries(mapping)) {
          if (dbCol !== "phone_number" && dbCol !== "customer_name") {
            metadata[dbCol] = row[csvCol];
          }
        }
        contact.metadata = metadata;

        return contact;
      });

      const { data: contacts, error: contactError } = await supabase
        .from("contacts")
        .upsert(contactInserts, { onConflict: "account_id, phone" })
        .select("id, phone");

      if (contactError) {
        throw new Error(`Contact upsert failed: ${contactError.message}`);
      }

      // B) Upsert Leads
      const leadInserts = contacts.map(c => ({
        account_id: accountId,
        contact_id: c.id,
        status: "queued",
        updated_at: new Date().toISOString()
      }));

      const { data: leads, error: leadError } = await supabase
        .from("leads")
        .upsert(leadInserts, { onConflict: "account_id, contact_id" })
        .select("id, contact_id");

      if (leadError) {
        throw new Error(`Lead upsert failed: ${leadError.message}`);
      }

      // C) Create Campaign Leads
      const campaignLeadInsertsRaw = batch.map(row => {
        const contact = contacts.find(c => c.phone === row._normalized_phone);
        const lead = leads.find(l => l.contact_id === contact?.id);
        
        if (!lead) return null;

        const campaignLeadId = crypto.randomUUID();

        const variables: any = {
          ...Object.fromEntries(
            Object.entries(mapping).map(([csvCol, dbCol]) => [dbCol, row[csvCol]])
          ),
          phone_number: row._normalized_phone,
          internal_lead_id: campaignLeadId,
          source: "csv",
          is_live_call: true,
        };

        return {
          id: campaignLeadId,
          campaign_id: campaignId,
          lead_id: lead.id,
          account_id: accountId,
          variables,
          status: "queued"
        };
      }).filter(Boolean);

      // NEW: Skip leads that already exist in this campaign
      const { data: existingCLs } = await supabase
        .from("campaign_leads")
        .select("lead_id")
        .eq("campaign_id", campaignId)
        .in("lead_id", campaignLeadInsertsRaw.map(cl => cl!.lead_id));

      const existingLeadIds = new Set(existingCLs?.map(cl => cl.lead_id) || []);
      const campaignLeadInserts = campaignLeadInsertsRaw.filter(cl => !existingLeadIds.has(cl!.lead_id));

      if (campaignLeadInserts.length > 0) {
        const { error: campLeadError } = await supabase
          .from("campaign_leads")
          .insert(campaignLeadInserts);

        if (campLeadError) {
          throw new Error(`Campaign lead insert failed: ${campLeadError.message}`);
        }

        console.log(`[api/campaigns/mapping] Batch: Upserted ${contacts.length} contacts, ${leads.length} leads, Inserted ${campaignLeadInserts.length} NEW campaign_leads (skipped ${existingLeadIds.size})`);
        importedCount += campaignLeadInserts.length;
        allInsertedLeads.push(...campaignLeadInserts);
      } else {
        console.log(`[api/campaigns/mapping] Batch: All ${batch.length} leads already exist in this campaign. Skipping.`);
      }
    }

    console.log(`[api/campaigns/mapping] Completed importing ${importedCount} leads`);
    
    // Update total leads count (incrementally)
    const { data: latestCamp } = await supabase.from("campaigns").select("total_leads").eq("id", campaignId).single();
    const newTotal = (latestCamp?.total_leads || 0) + importedCount;
    await supabase.from("campaigns").update({ total_leads: newTotal }).eq("id", campaignId);

    // 5. Trigger logic: only start calls if the campaign is already launched (running or completed)
    if (campaign.status === "running" || campaign.status === "completed") {
      const { after } = await import("next/server");
      const { triggerSingleLead } = await import("@/services/leadCallTrigger");
      
      // Auto-resume campaign if it was previously completed
      if (campaign.status === "completed") {
        await supabase.from("campaigns").update({ status: "running" }).eq("id", campaignId);
        console.log(`[api/campaigns/mapping] Campaign ${campaignId} resumed from completed to running.`);
      }
      
      after(async () => {
        console.log(`[api/campaigns/mapping] Campaign ${campaignId} is active. Triggering ${allInsertedLeads.length} new leads.`);
        for (const cl of allInsertedLeads) {
          try {
            const { data: currentCampaign } = await supabase
              .from("campaigns")
              .select("omnidim_bulk_id")
              .eq("id", campaignId)
              .single();

            await triggerSingleLead(
              supabase,
              cl.id,
              cl.lead_id,
              { 
                id: campaignId, 
                omnidim_bulk_id: currentCampaign?.omnidim_bulk_id ?? "",
                account_id: accountId
              }
            );
          } catch (err) {
            console.error(`[api/campaigns/mapping] Failed to trigger lead ${cl.id}:`, err);
          }
        }
      });
    }

    return NextResponse.json({
      success: true,
      importedCount,
      skippedCount: uniqueRows.length - importedCount,
      duplicateCount: csvData.length - uniqueRows.length
    });

  } catch (err) {
    console.error("[api/campaigns/mapping] POST error:", err);
    return NextResponse.json({ 
      error: err instanceof Error ? err.message : "Internal server error" 
    }, { status: 500 });
  }
}
