/**
 * services/analytics/usage-metrics.ts
 *
 * Analytics query functions for usage trends and credit metrics.
 * Reads from lead_activities (live) and metrics (pre-aggregated daily roll-ups).
 * Also provides upsertDailyMetrics for maintaining the metrics table.
 *
 * Every function accepts an injected SupabaseClient.
 * Server-side only — never import in client components.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  BalanceAnalyticsSummary,
  TimeSeriesData,
  DailyMetricPoint,
} from "@/lib/types";

// ─────────────────────────────────────────────────────────────────────────────
// Private helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns an array of YYYY-MM-DD strings from `from` to `to` inclusive,
 * iterating by UTC day. Both args are YYYY-MM-DD strings.
 */
function generateDateRange(from: string, to: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);

  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return dates;
}

/** Format a Date as YYYY-MM-DD in UTC */
function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// ─────────────────────────────────────────────────────────────────────────────
// getAnalyticsSummary (Responsible for Usage Summary Cards)
// ─────────────────────────────────────────────────────────────────────────────

export async function getAnalyticsSummary(
  supabase: SupabaseClient,
  account_id: string,
  dateRange: { from: Date; to: Date } | null = null,
  mode: "live" | "test" = "live",
): Promise<BalanceAnalyticsSummary> {
  // ── 1. Balance totals from accounts table ──────────────────────────────────
  const { data: account, error: accountErr } = await supabase
    .from("accounts")
    .select(
      "committed_balance, purchased_balance, consumed_balance, remaining_balance",
    )
    .eq("id", account_id)
    .single();

  if (accountErr || !account) {
    throw new Error(
      `Failed to fetch account: ${accountErr?.message ?? "not found"}`,
    );
  }

  const committed_balance = Number(account.committed_balance ?? 0);
  const purchased_balance = Number(account.purchased_balance ?? 0);
  const consumed_balance = Number(account.consumed_balance ?? 0);
  const remaining_balance = Number(account.remaining_balance ?? 0);
  const utilization_pct =
    purchased_balance > 0
      ? Number(((consumed_balance / purchased_balance) * 100).toFixed(2))
      : 0;

  // ── 2. Call activity within the window ───────────────────────────────────
  let query = supabase
    .from("lead_activities")
    .select("amount_deducted, duration_seconds, created_at, event_type, metadata")
    .eq("account_id", account_id)
    .eq("stage", "call");

  if (dateRange) {
    query = query
      .gte("created_at", dateRange.from.toISOString())
      .lt("created_at", dateRange.to.toISOString());
  }

  // Apply Mode Filter
  let q = query as any;
  if (mode === "test") {
    // Only show test calls
    q = q.or("metadata->>is_live_call.neq.true,metadata->>is_live_call.is.null");
  } else {
    // Show only campaign/live calls
    q = q.eq("metadata->>is_live_call", "true");
  }

  const { data: rows, error: callsErr } = await q;

  if (callsErr) {
    throw new Error(`Failed to fetch call activity: ${callsErr.message}`);
  }

  const callRows = rows ?? [];
  const total_calls_in_window = callRows.length;

  // ── 3. Group by date to count active days ─────────────────────────────────
  const activeDaySet = new Set<string>();
  let totalBalanceInWindow = 0;
  let totalDurationInWindow = 0;

  for (const row of callRows) {
    const dateKey = new Date(row.created_at).toISOString().slice(0, 10);
    activeDaySet.add(dateKey);
    totalBalanceInWindow += Number(row.amount_deducted ?? 0);
    totalDurationInWindow += Number(row.duration_seconds ?? 0);
  }

  const active_days = activeDaySet.size;

  const avg_daily_balance_consumed =
    active_days > 0 ? Number((totalBalanceInWindow / active_days).toFixed(2)) : 0;

  const avg_daily_call_duration_seconds =
    active_days > 0
      ? Number((totalDurationInWindow / active_days).toFixed(2))
      : 0;

  return {
    committed_balance,
    purchased_balance,
    consumed_balance,
    remaining_balance,
    utilization_pct,
    avg_daily_balance_consumed,
    avg_daily_call_duration_seconds,
    total_calls_in_window,
    window_days: active_days, // active days, not the requested window size
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// getTimeSeriesData (Responsible for Usage Charts)
// ─────────────────────────────────────────────────────────────────────────────

export async function getTimeSeriesData(
  supabase: SupabaseClient,
  account_id: string,
  range: { from?: string; to?: string } = {},
  mode: "live" | "test" = "live",
): Promise<TimeSeriesData> {
  // Default range: last 30 days
  const today = new Date();
  const defaultFrom = new Date(today);
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 29); // 30 days inclusive

  const from = range.from ?? toDateStr(defaultFrom);
  const to = range.to ?? toDateStr(today);

  // ── 1. Query pre-aggregated metrics table ─────────────────────────────────
  // NOTE: The metrics table is global/aggregated.
  // If mode is 'test', we ALWAYS fall back to live query since metrics table doesn't distinguish.
  // If mode is 'live', we might still use metrics but it might include test calls if not cleaned.
  // For simplicity and correctness with the new requirement, let's just use live fallback if mode is provided.

  const metricsMap = new Map<string, DailyMetricPoint>();

  if (mode === "live") {
    const { data: metricRows, error: metricsErr } = await supabase
      .from("metrics")
      .select(
        "date, balance_consumed, calls_made, calls_duration_seconds_total, avg_duration_seconds",
      )
      .eq("account_id", account_id)
      .gte("date", from)
      .lte("date", to)
      .order("date", { ascending: true });

    if (!metricsErr) {
      for (const row of metricRows ?? []) {
        const dateStr =
          typeof row.date === "string" ? row.date : toDateStr(new Date(row.date));
        metricsMap.set(dateStr, {
          date: dateStr,
          balance_consumed: Number(row.balance_consumed ?? 0),
          calls_count: Number(row.calls_made ?? 0),
          total_duration_seconds: Number(row.calls_duration_seconds_total ?? 0),
          avg_duration_seconds: Number(row.avg_duration_seconds ?? 0),
        });
      }
    }
  }

  // ── 2. Live fallback/override ─────────────────────────────────
  const allDates = generateDateRange(from, to);
  // If mode is 'test', we need all dates from live. 
  // If mode is 'live', we need dates missing from metrics.
  const datesToFetch = mode === "test" ? allDates : allDates.filter((d) => !metricsMap.has(d));

  if (datesToFetch.length > 0) {
    const minMissing = datesToFetch[0];
    const maxMissing = datesToFetch[datesToFetch.length - 1];

    let liveQ = supabase
      .from("lead_activities")
      .select("amount_deducted, duration_seconds, status, created_at, metadata")
      .eq("account_id", account_id)
      .eq("stage", "call")
      .gte("created_at", `${minMissing}T00:00:00Z`)
      .lt("created_at", `${maxMissing}T23:59:59.999Z`);

    let q = liveQ as any;
    if (mode === "test") {
      q = q.or("metadata->>is_live_call.neq.true,metadata->>is_live_call.is.null");
    } else {
      q = q.eq("metadata->>is_live_call", "true");
    }

    const { data: liveRows, error: liveErr } = await q;

    if (liveErr) {
      console.error("[getTimeSeriesData] live fallback error:", liveErr);
    } else {
      // Group live data by date
      const liveGroups = new Map<string, any[]>();
      for (const row of liveRows ?? []) {
        const dStr = new Date(row.created_at).toISOString().slice(0, 10);
        if (!liveGroups.has(dStr)) liveGroups.set(dStr, []);
        liveGroups.get(dStr)?.push(row);
      }

      // Populate metricsMap with aggregated live data
      for (const dateStr of datesToFetch) {
        const live = liveGroups.get(dateStr) ?? [];
        const calls_count = live.length;
        const total_duration_seconds = live.reduce(
          (sum: number, r: any) => sum + Number(r.duration_seconds ?? 0),
          0,
        );
        const balance_consumed = live.reduce(
          (sum: number, r: any) => sum + Number(r.amount_deducted ?? 0),
          0,
        );
        const connected = live.filter((r: any) => r.status === "completed")
          .length;
        const avg_duration_seconds =
          connected > 0
            ? Number((total_duration_seconds / connected).toFixed(2))
            : 0;

        metricsMap.set(dateStr, {
          date: dateStr,
          balance_consumed,
          calls_count,
          total_duration_seconds,
          avg_duration_seconds,
        });
      }
    }
  }

  // ── 4. Fill all dates in range (zero for missing days) ───────────────────
  const daily: DailyMetricPoint[] = allDates.map(
    (dateStr) =>
      metricsMap.get(dateStr) ?? {
        date: dateStr,
        balance_consumed: 0,
        calls_count: 0,
        total_duration_seconds: 0,
        avg_duration_seconds: 0,
      }
  );

  const total_balance_in_range = daily.reduce((s, d) => s + d.balance_consumed, 0);
  const total_calls_in_range = daily.reduce((s, d) => s + d.calls_count, 0);

  return { daily, from, to, total_balance_in_range, total_calls_in_range };
}

// ─────────────────────────────────────────────────────────────────────────────
// upsertDailyMetrics (Background Maintenance)
// ─────────────────────────────────────────────────────────────────────────────

export async function upsertDailyMetrics(
  supabase: SupabaseClient,
  account_id: string,
  date: string // YYYY-MM-DD
): Promise<void> {
  // ── 1. Aggregate lead_activities for this account + date ──────────────────
  const { data: activities, error: activitiesErr } = await supabase
    .from("lead_activities")
    .select("status, outcome, duration_seconds, amount_deducted, metadata")
    .eq("account_id", account_id)
    .eq("stage", "call")
    .eq("metadata->>is_live_call", "true")
    .gte("created_at", `${date}T00:00:00Z`)
    .lt("created_at", `${date}T23:59:59.999Z`);

  if (activitiesErr) {
    throw new Error(`Failed to aggregate activities for ${date}: ${activitiesErr.message}`);
  }

  const rows = activities ?? [];
  const calls_made = rows.length;
  const calls_connected = rows.filter((r) => r.status === "completed").length;
  const calls_failed = rows.filter((r) => r.status === "failed").length;
  const qualified = rows.filter((r) => r.outcome === "interested").length;
  const disqualified = rows.filter((r) => r.outcome === "not_interested").length;
  const totalDuration = rows.reduce(
    (s: number, r: any) => s + Number(r.duration_seconds ?? 0),
    0,
  );
  const totalBalance = rows.reduce(
    (s: number, r: any) => s + Number(r.amount_deducted ?? 0),
    0,
  );

  // Divide by calls_connected — failed calls have no duration data
  const avg_duration_seconds =
    calls_connected > 0
      ? Number((totalDuration / calls_connected).toFixed(2))
      : 0;

  // ── 2. Count leads created on this date ───────────────────────────────────
  const { count: total_leads } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("account_id", account_id)
    .gte("created_at", `${date}T00:00:00Z`)
    .lt("created_at", `${date}T23:59:59.999Z`);

  // ── 3. Upsert into metrics ────────────────────────────────────────────────
  const { error: upsertErr } = await supabase.from("metrics").upsert(
    {
      account_id,
      date,
      total_leads: total_leads ?? 0,
      calls_made,
      calls_connected,
      calls_failed,
      qualified,
      disqualified,
      avg_duration_seconds,
      balance_consumed: totalBalance,
      calls_duration_seconds_total: totalDuration,
    },
    { onConflict: "account_id,date" }
  );

  if (upsertErr) {
    throw new Error(`Failed to upsert daily metrics for ${date}: ${upsertErr.message}`);
  }
}
