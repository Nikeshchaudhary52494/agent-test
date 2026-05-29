import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runDataExtraction } from "@/services/call-analysis/runDataExtraction";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { activity_id, transcript } = await req.json();

  if (!activity_id || !transcript) {
    return NextResponse.json(
      { error: "Missing activity_id or transcript" },
      { status: 400 },
    );
  }

  try {
    const result = await runDataExtraction(supabase, activity_id, transcript);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("[extract-data] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to extract data" },
      { status: 500 },
    );
  }
}
