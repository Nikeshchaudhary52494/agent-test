/**
 * GET /api/analytics/summary
 * Returns balance + call usage analytics summary for a given account.
 * Uses RLS-enforced client.
 *
 * NOTE: This is a NEW sub-route and does NOT conflict with the existing
 * GET /api/analytics route.ts which handles the main dashboard analytics.
 * This route provides the billing/balance perspective; the existing route
 * provides the call-log operational perspective.
 *
 * Query params:
 *   account_id   (required, UUID)
 *   window_days  (optional, integer 1–365, default 30)
 *                NOTE: window_days in the RESPONSE = active days with calls,
 *                not the requested window. See BalanceAnalyticsSummary type.
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAnalyticsSummary } from "@/services/analytics/usage-metrics";
import { parseDateFilterType, resolveDateRange } from "@/lib/date-filter";
import { getAccountAgentContext } from "@/lib/account/agent-context";

export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const params = req.nextUrl.searchParams;
    let account_id = params.get("account_id");
    if (!account_id) {
      const { accountId } = await getAccountAgentContext(supabase, user);
      if (!accountId) {
        return NextResponse.json({ error: "No account found for user" }, { status: 400 });
      }
      account_id = accountId;
    }

    const filterType = parseDateFilterType(params.get("filter_type"));
    const startDate = params.get("start_date");
    const endDate = params.get("end_date");
    const mode = (params.get("mode") as "live" | "test") || "live";
    const dateRange = resolveDateRange({ filterType, startDate, endDate });

    const summary = await getAnalyticsSummary(supabase, account_id, dateRange, mode);
    return NextResponse.json({ data: summary });
  } catch (err) {
    console.error("[GET /api/analytics/summary]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
