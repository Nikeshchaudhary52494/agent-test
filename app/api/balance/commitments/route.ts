/**
 * GET /api/credits/commitments
 * Returns all commitment history for a given account_id.
 * Uses RLS-enforced client.
 *
 * Query params:
 *   account_id  (required, UUID)
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getBalanceCommitmentHistory } from "@/services/balance";

export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const account_id = req.nextUrl.searchParams.get("account_id");
    if (!account_id) {
      return NextResponse.json({ error: "account_id is required" }, { status: 400 });
    }

    const commitments = await getBalanceCommitmentHistory(supabase, account_id);
    return NextResponse.json({ data: commitments });
  } catch (err) {
    console.error("[GET /api/credits/commitments]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
