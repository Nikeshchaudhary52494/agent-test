"use client";

import { cn } from "@/lib/utils";
import { CalendarDays } from "lucide-react";
import type { DateFilterType } from "@/lib/date-filter";

export type { DateFilterType };

const OPTIONS: { label: string; value: DateFilterType }[] = [
  { label: "All time",      value: "ALL_TIME"      },
  { label: "Past 7 days",   value: "PAST_7_DAYS"   },
  { label: "Last month",    value: "LAST_MONTH"    },
  { label: "Last 3 months", value: "LAST_3_MONTHS" },
];

interface DateFilterSelectProps {
  value: DateFilterType;
  onChange: (value: DateFilterType) => void;
  className?: string;
}

export function DateFilterSelect({ value, onChange, className }: DateFilterSelectProps) {
  return (
    <div className={cn("relative inline-flex items-center gap-1.5", className)}>
      <CalendarDays className="absolute left-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as DateFilterType)}
        className="h-9 rounded-md border border-border/50 bg-card/60 pl-8 pr-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 cursor-pointer"
      >
        {OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
