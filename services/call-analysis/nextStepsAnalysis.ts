import { SupabaseClient } from '@supabase/supabase-js';
import { generateNextSteps } from './nextSteps';

const MIN_TRANSCRIPT_LENGTH = 50;

export async function runNextStepsAnalysis(
  supabase: SupabaseClient,
  activityId: string,
  transcript: string,
): Promise<{ success: boolean; reason?: string; next_steps?: string[] }> {

  if (!transcript || transcript.trim().length < MIN_TRANSCRIPT_LENGTH) {
    return { success: false, reason: 'transcript_too_short' };
  }

  // Idempotency: skip if next_steps already exist
  const { data: existing, error: fetchErr } = await supabase
    .from('lead_activities')
    .select('metadata')
    .eq('id', activityId)
    .single();

  if (fetchErr) throw new Error(`[nextStepsAnalysis] fetch failed: ${fetchErr.message}`);

  const meta = (existing?.metadata ?? {}) as Record<string, unknown>;
  if (Array.isArray(meta.next_steps) && meta.next_steps.length > 0) {
    return { success: false, reason: 'already_generated' };
  }

  const result = await generateNextSteps(transcript);

  const { error: updateErr } = await supabase
    .from('lead_activities')
    .update({
      metadata: { ...meta, next_steps: result.next_steps },
    })
    .eq('id', activityId);

  if (updateErr) throw new Error(`[nextStepsAnalysis] update failed: ${updateErr.message}`);

  return { success: true, next_steps: result.next_steps };
}
