import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { user } = await resolveUser(req);
    
    if (!user) {
      console.error("[api/voice-agents/cartesia-voices] Auth failed: No user resolved");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const apiKey = process.env.CARTESIA_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Cartesia API key not configured" }, { status: 500 });
    }

    const response = await fetch("https://api.cartesia.ai/voices", {
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Cartesia-Version": "2024-06-10",
      },
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json({ error: `Cartesia API error: ${error}` }, { status: response.status });
    }

    const result = await response.json();
    return NextResponse.json(Array.isArray(result) ? result : (result.data || []));
  } catch (err) {
    console.error("[api/voice-agents/cartesia-voices] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
