import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runNextStepsAnalysis } from '@/services/call-analysis/nextStepsAnalysis';

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { activity_id, transcript } = await req.json();

  if (!activity_id || !transcript) {
    return NextResponse.json(
      { error: 'Missing activity_id or transcript' },
      { status: 400 }
    );
  }

  const result = await runNextStepsAnalysis(supabase, activity_id, transcript);
  return NextResponse.json(result);
}
