/**
 * GET /api/balance/summary
 * Returns the balance summary for a given account_id from the account_balance_summary view.
 * Uses RLS-enforced client — caller must be authenticated and own the account.
 *
 * Query params:
 *   account_id  (required, UUID)
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountBalanceSummary } from "@/services/balance";
import { getAccountAgentContext } from "@/lib/account/agent-context";

export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let account_id = req.nextUrl.searchParams.get("account_id");
    if (!account_id) {
      const { accountId } = await getAccountAgentContext(supabase, user);
      if (!accountId) {
        return NextResponse.json({ error: "No account found for user" }, { status: 400 });
      }
      account_id = accountId;
    }

    const summary = await getAccountBalanceSummary(supabase, account_id);
    return NextResponse.json({ data: summary });
  } catch (err) {
    console.error("[GET /api/balance/summary]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
