/**
 * GET /api/credits/ledger
 * Returns credit ledger entries for a given account_id.
 * Uses RLS-enforced client (SELECT only — inserts are service-role only).
 *
 * Query params:
 *   account_id   (required, UUID)
 *   entry_type   (optional, "debit" | "credit")
 *   from         (optional, ISO timestamp)
 *   to           (optional, ISO timestamp)
 *   limit        (optional, integer, default 100, max 500)
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getBalanceLedger } from "@/services/balance";

export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const params = req.nextUrl.searchParams;
    const account_id = params.get("account_id");
    if (!account_id) {
      return NextResponse.json({ error: "account_id is required" }, { status: 400 });
    }

    const entry_type = params.get("entry_type") as "debit" | "credit" | null;
    if (entry_type && entry_type !== "debit" && entry_type !== "credit") {
      return NextResponse.json(
        { error: "entry_type must be 'debit' or 'credit'" },
        { status: 400 }
      );
    }

    const from = params.get("from") ?? undefined;
    const to = params.get("to") ?? undefined;
    const limitParam = params.get("limit");
    const limit = limitParam ? Math.max(1, Math.min(500, parseInt(limitParam, 10))) : 100;

    const entries = await getBalanceLedger(supabase, account_id, {
      entry_type: entry_type ?? undefined,
      from,
      to,
      limit,
    });

    return NextResponse.json({ data: entries });
  } catch (err) {
    console.error("[GET /api/credits/ledger]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
