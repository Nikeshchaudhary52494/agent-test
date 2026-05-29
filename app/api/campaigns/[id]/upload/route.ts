import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import Papa from "papaparse";

/**
 * POST /api/campaigns/[id]/upload
 * Parses a CSV file and returns a preview of headers and data.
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

    const { id } = await params;
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (!file.name.endsWith(".csv")) {
      return NextResponse.json({ error: "Only CSV files are allowed" }, { status: 400 });
    }

    const text = await file.text();
    
    // Parse CSV
    const result = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
    });

    if (result.errors.length > 0 && result.data.length === 0) {
      return NextResponse.json(
        { error: "Failed to parse CSV", details: result.errors },
        { status: 400 }
      );
    }

    const headers = result.meta.fields || [];
    const preview = result.data.slice(0, 5);

    return NextResponse.json({
      headers,
      preview,
      rowCount: result.data.length
    });

  } catch (err) {
    console.error("[api/campaigns/upload] POST error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
