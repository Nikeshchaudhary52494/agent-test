/**
 * GET /api/analytics/timeseries
 * Returns daily time-series data for chart rendering.
 * Reads from pre-aggregated metrics table; falls back to live lead_activities for
 * dates missing from metrics (including today).
 * Uses RLS-enforced client.
 *
 * Query params:
 *   account_id  (required, UUID)
 *   from        (optional, YYYY-MM-DD, default: 30 days ago)
 *   to          (optional, YYYY-MM-DD, default: today)
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getTimeSeriesData } from "@/services/analytics/usage-metrics";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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

    const from = params.get("from") ?? undefined;
    const to = params.get("to") ?? undefined;

    if (from && !DATE_RE.test(from)) {
      return NextResponse.json(
        { error: "from must be in YYYY-MM-DD format" },
        { status: 400 }
      );
    }
    if (to && !DATE_RE.test(to)) {
      return NextResponse.json(
        { error: "to must be in YYYY-MM-DD format" },
        { status: 400 }
      );
    }
    if (from && to && from > to) {
      return NextResponse.json(
        { error: "from must be on or before to" },
        { status: 400 }
      );
    }

    const mode = (params.get("mode") as "live" | "test") || "live";
    const timeseries = await getTimeSeriesData(supabase, account_id, { from, to }, mode);
    return NextResponse.json({ data: timeseries });
  } catch (err) {
    console.error("[GET /api/analytics/timeseries]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
