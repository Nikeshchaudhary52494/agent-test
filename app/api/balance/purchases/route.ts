/**
 * GET /api/credits/purchases
 * Returns the purchase history for a given account_id.
 * Uses RLS-enforced client.
 *
 * Query params:
 *   account_id  (required, UUID)
 *   limit       (optional, integer, default 50)
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getBalancePurchaseHistory } from "@/services/balance";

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

    const limitParam = req.nextUrl.searchParams.get("limit");
    const limit = limitParam ? Math.max(1, Math.min(500, parseInt(limitParam, 10))) : 50;

    const purchases = await getBalancePurchaseHistory(supabase, account_id, limit);
    return NextResponse.json({ data: purchases });
  } catch (err) {
    console.error("[GET /api/credits/purchases]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
