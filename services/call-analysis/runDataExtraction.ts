import { SupabaseClient } from "@supabase/supabase-js";
import { extractFieldsFromTranscript } from "./extractFields";
import { extractAdvancedDataFromTranscript } from "./extractAdvancedData";

export async function runDataExtraction(
  supabase: SupabaseClient,
  id: string, // Can be activityId or callId
  transcript: string,
  providedAgentId?: string | number | null,
): Promise<{
  success: boolean;
  extractedFields?: Record<string, unknown>;
  advancedData?: Record<string, unknown>;
}> {
  if (!transcript || transcript.trim().length < 50) {
    return { success: false };
  }

  const table = "lead_activities";

  const { data: existing, error: fetchErr } = await supabase
    .from(table)
    .select("metadata, lead_id")
    .eq("id", id)
    .single();

  if (fetchErr)
    throw new Error(`[dataExtraction] fetch failed from ${table}: ${fetchErr.message}`);

  const meta = (existing?.metadata as Record<string, any>) || {};
  const agentId = providedAgentId || meta.internal_agent_id || meta.omnidim_agent_id;
  let extractionConfig: any[] = [];
  let advancedSchema: any = null;
  let isDataExtractionEnabled = false;
  let isAgentPerformanceEnabled = false;

  if (agentId) {
    const { data: agentData } = await supabase
      .from("voice_agents")
      .select("integrations, has_advanced_extraction, has_agent_performance")
      .or(`id.eq.${agentId},omnidim_agent_id.eq.${agentId}`)
      .maybeSingle();

    const integrations = agentData?.integrations || {};
    isDataExtractionEnabled = agentData?.has_advanced_extraction === true;
    isAgentPerformanceEnabled = agentData?.has_agent_performance === true;

    if (
      isDataExtractionEnabled &&
      integrations.extraction_config &&
      Array.isArray(integrations.extraction_config)
    ) {
      extractionConfig = integrations.extraction_config;
    }
    
    // Note: advancedSchema from agent_extraction_schemas is currently disabled
    // because the table does not exist in this database.
  }

  const [extractedFields, advancedData] = await Promise.all([
    (extractionConfig.length > 0 || isAgentPerformanceEnabled)
      ? extractFieldsFromTranscript(transcript, extractionConfig)
      : Promise.resolve(null),
    advancedSchema
      ? extractAdvancedDataFromTranscript(transcript, advancedSchema)
      : Promise.resolve(null),
  ]);

  // Split performance metrics from other extracted fields
  const performanceFields = ["agent_tone", "script_adherence", "cross_sell", "faq_accuracy"];
  const finalExtractedFields: Record<string, any> = {};
  const finalPerformanceMetrics: Record<string, any> = {};

  if (extractedFields) {
    Object.entries(extractedFields).forEach(([key, value]) => {
      if (performanceFields.includes(key)) {
        finalPerformanceMetrics[key] = value;
      } else {
        finalExtractedFields[key] = value;
      }
    });
  }

  // Update the call/activity metadata
  const { error: updateErr } = await supabase
    .from(table)
    .update({
      metadata: {
        ...(existing?.metadata ?? {}),
        extracted_fields: {
          ...(existing?.metadata?.extracted_fields ?? {}),
          ...finalExtractedFields
        },
        advanced_extracted_data: {
          ...(existing?.metadata?.advanced_extracted_data ?? {}),
          ...finalPerformanceMetrics,
          ...(advancedData ?? {})
        },
      },
    })
    .eq("id", id);

  if (updateErr)
    throw new Error(`[dataExtraction] update failed on ${table} for ${id}: ${updateErr.message}`);

  // If this is a call linked to a lead, also sync to campaign_leads.variables
  if (existing?.lead_id && finalExtractedFields && Object.keys(finalExtractedFields).length > 0) {
    const { data: campaignLeads } = await supabase
      .from("campaign_leads")
      .select("variables")
      .eq("lead_id", existing.lead_id)
      .maybeSingle();

    if (campaignLeads) {
      await supabase
        .from("campaign_leads")
        .update({
          variables: {
            ...(campaignLeads.variables ?? {}),
            ...finalExtractedFields,
          }
        })
        .eq("lead_id", existing.lead_id);
      
      console.log(`[dataExtraction] Synced extracted fields to campaign_leads for lead ${existing.lead_id}`);
    }
  }

  console.log(`[dataExtraction] Successfully updated ${table} for ${id}`, {
    fields: Object.keys(finalExtractedFields || {}),
    hasAdvanced: isDataExtractionEnabled,
    hasPerformance: isAgentPerformanceEnabled
  });

  return {
    success: true,
    extractedFields: finalExtractedFields || undefined,
    advancedData: advancedData || undefined,
  };
}
