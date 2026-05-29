import { SupabaseClient } from '@supabase/supabase-js';
import { analyzeTranscript } from './insights';
import type { CallInsights, CallOutcome } from '@/lib/types';

const MIN_TRANSCRIPT_LENGTH = 50;

export async function runCallAnalysis(
  supabase: SupabaseClient,
  activityId: string,
  transcript: string,
): Promise<{ success: boolean; reason?: string; insights?: CallInsights; outcome?: CallOutcome }> {

  if (!transcript || transcript.trim().length < MIN_TRANSCRIPT_LENGTH) {
    return { success: false, reason: 'transcript_too_short' };
  }

  const { data: existing, error: fetchErr } = await supabase
    .from('lead_activities')
    .select('metadata')
    .eq('id', activityId)
    .single();

  if (fetchErr) throw new Error(`[callAnalysis] fetch failed: ${fetchErr.message}`);

  const result = await analyzeTranscript(transcript);

  const isLowInteraction = existing?.metadata?.low_interaction === true;
  const finalOutcome = isLowInteraction ? 'low_interaction' : result.outcome;

  const { error: updateErr } = await supabase
    .from('lead_activities')
    .update({
      outcome: finalOutcome,
      metadata: {
        ...(existing?.metadata ?? {}),
        insights: result.insights,
        insights_raw: result.insights_raw,
      },
    })
    .eq('id', activityId);

  if (updateErr) throw new Error(`[callAnalysis] update failed: ${updateErr.message}`);

  return { success: true, insights: result.insights, outcome: result.outcome };
}
