/**
 * lib/date-filter.ts
 *
 * Single, canonical source of truth for date range computation.
 * Used by all API routes — never duplicated.
 *
 * The frontend sends only a `filter_type` string; this module
 * resolves exact UTC boundaries on the server.
 */

export type DateFilterType =
  | "PAST_7_DAYS"
  | "LAST_MONTH"
  | "LAST_3_MONTHS"
  | "ALL_TIME";

export const DATE_FILTER_OPTIONS: { label: string; value: DateFilterType }[] = [
  { label: "All time",       value: "ALL_TIME"      },
  { label: "Past 7 days",    value: "PAST_7_DAYS"   },
  { label: "Last month",     value: "LAST_MONTH"    },
  { label: "Last 3 months",  value: "LAST_3_MONTHS" },
];

export function parseDateFilterType(raw: string | null | undefined): DateFilterType {
  const valid: DateFilterType[] = ["PAST_7_DAYS", "LAST_MONTH", "LAST_3_MONTHS", "ALL_TIME"];
  if (raw && valid.includes(raw as DateFilterType)) {
    return raw as DateFilterType;
  }
  return "ALL_TIME";
}

/**
 * Returns { from, to } Date objects for the given filter type or custom dates,
 * or null if no date filtering should be applied (ALL_TIME).
 *
 * Precedence: Custom start/end dates override predefined filterType.
 * Timezone: All boundaries are generated based on the server/local timezone
 * midnight so that exact days are captured perfectly regardless of timezone offset.
 */
export interface DateRangeInput {
  filterType?: DateFilterType;
  startDate?: string | null;
  endDate?: string | null;
}

export function resolveDateRange(
  input: DateRangeInput | DateFilterType
): { from: Date; to: Date } | null {
  const params = typeof input === "string" ? { filterType: input } : input;
  const { filterType, startDate, endDate } = params;

  // ── Custom Date Range Precedence ──
  // Expected format: YYYY-MM-DD (e.g. from calendar picker)
  if (startDate && endDate) {
    const startParts = startDate.split("-").map(Number);
    const endParts = endDate.split("-").map(Number);
    
    if (startParts.length === 3 && endParts.length === 3) {
      // Local midnight for the start date
      const from = new Date(startParts[0], startParts[1] - 1, startParts[2]);
      // Local midnight for the end date + 1 day (exclusive top boundary)
      const to = new Date(endParts[0], endParts[1] - 1, endParts[2] + 1);
      
      if (!isNaN(from.getTime()) && !isNaN(to.getTime())) {
        return { from, to };
      }
    }
  }

  // ── Predefined Filter Logic ──
  const resolvedFilterType = filterType || "ALL_TIME";
  const now = new Date();

  if (resolvedFilterType === "ALL_TIME") {
    return null; // caller should skip date predicates
  }

  if (resolvedFilterType === "PAST_7_DAYS") {
    // Start of tomorrow (local midnight) - exclusive top boundary
    const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    // Start of 7 days ago (local midnight)
    const sevenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
    return { from: sevenDaysAgo, to: startOfTomorrow };
  }

  if (resolvedFilterType === "LAST_MONTH") {
    // Start of next calendar month (local midnight)
    const firstDayNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    // Start of previous calendar month (local midnight)
    const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return { from: firstDayLastMonth, to: firstDayNextMonth };
  }

  if (resolvedFilterType === "LAST_3_MONTHS") {
    // Start of next calendar month (local midnight)
    const firstDayNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    // Start of 3 calendar months ago (local midnight)
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
    return { from: threeMonthsAgo, to: firstDayNextMonth };
  }

  return null;
}
