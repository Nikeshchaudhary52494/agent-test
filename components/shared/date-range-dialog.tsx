"use client";

import { useMemo, useRef, useState } from "react";
import type { DateRange } from "react-day-picker";
import { addDays, format } from "date-fns";
import type { DateFilterType } from "@/lib/date-filter";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";

export interface DateRangeDialogProps {
  label?: string;
  filterType: DateFilterType;
  startDate?: string | null;
  endDate?: string | null;
  onChange: (next: {
    filterType: DateFilterType;
    startDate: string | null;
    endDate: string | null;
  }) => void;
}

function toYMD(date: Date | undefined | null): string | null {
  if (!date) return null;
  return format(date, "yyyy-MM-dd");
}

function ymdToDate(ymd: string | null | undefined): Date | undefined {
  if (!ymd) return undefined;
  const d = new Date(ymd);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function startOfDayLocal(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function inclusiveRangeFromFilterType(filterType: DateFilterType) {
  const now = new Date();

  if (filterType === "PAST_7_DAYS") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
    const inclusiveEnd = addDays(new Date(now.getFullYear(), now.getMonth(), now.getDate()), -1);
    return { from: start, to: inclusiveEnd };
  }

  if (filterType === "LAST_MONTH") {
    const firstDayThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const inclusiveEnd = addDays(firstDayThisMonth, -1);
    return { from: firstDayLastMonth, to: inclusiveEnd };
  }

  if (filterType === "LAST_3_MONTHS") {
    const firstDayThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
    const inclusiveEnd = addDays(firstDayThisMonth, -1);
    return { from: threeMonthsAgo, to: inclusiveEnd };
  }

  return { from: undefined, to: undefined };
}

export function DateRangeDialog({
  label = "Date Range",
  filterType,
  startDate,
  endDate,
  onChange,
}: DateRangeDialogProps) {
  const [open, setOpen] = useState(false);
  // Ref is needed because onOpenChange/onPointerDownOutside fire synchronously
  // in the same browser event as onSelect — React state won't have flushed yet.
  const isSelectingRef = useRef(false);

  const committedFrom = ymdToDate(startDate ?? null);
  const committedTo = ymdToDate(endDate ?? null);

  const committedPresetRange = useMemo(() => {
    if (committedFrom && committedTo) return { from: committedFrom, to: committedTo };
    if (filterType === "ALL_TIME") return undefined;
    const { from, to } = inclusiveRangeFromFilterType(filterType);
    return from && to ? { from, to } : undefined;
  }, [committedFrom, committedTo, filterType]);

  const [date, setDate] = useState<DateRange | undefined>(committedPresetRange);

  const buttonLabel = useMemo(() => {
    if (committedFrom && committedTo) {
      return `${format(committedFrom, "dd-MM-yyyy")} - ${format(committedTo, "dd-MM-yyyy")}`;
    }
    if (committedPresetRange?.from && committedPresetRange?.to && filterType !== "ALL_TIME") {
      return `${format(committedPresetRange.from, "dd-MM-yyyy")} - ${format(committedPresetRange.to, "dd-MM-yyyy")}`;
    }
    return label;
  }, [committedFrom, committedTo, committedPresetRange, filterType, label]);

  function applyCustomRange(next: DateRange | undefined) {
    if (!next?.from) {
      // Selection cleared
      isSelectingRef.current = false;
      setDate(next);
      return;
    }

    // ── FIRST CLICK (start date) ──
    // If we're NOT already mid-selection, treat ANY click as the start date.
    // RDP v9 may pass {from: X, to: X} when resetting a previous range,
    // so we can't rely on `!next.to` — we use our own ref as the source of truth.
    if (!isSelectingRef.current) {
      isSelectingRef.current = true;
      // Force-clear `to` so the calendar only highlights the start day.
      setDate({ from: next.from, to: undefined });
      return;
    }

    // ── SECOND CLICK (end date) ──
    isSelectingRef.current = false;
    const clickedDate = next.to ?? next.from;
    let from = startOfDayLocal(next.from);
    let to = startOfDayLocal(clickedDate);

    // Ensure from <= to regardless of click order
    if (from > to) [from, to] = [to, from];

    setDate({ from, to });
    onChange({
      filterType: "ALL_TIME",
      startDate: toYMD(from),
      endDate: toYMD(to),
    });
    setOpen(false);
  }

  const presets = useMemo(() => {
    const now = new Date();
    const today = startOfDayLocal(now);

    return [
      {
        id: "TODAY",
        label: "Today",
        kind: "custom" as const,
        make: () => ({ from: today, to: today }),
      },
      {
        id: "PAST_7_DAYS",
        label: "Last 7 days",
        kind: "filterType" as const,
        filterType: "PAST_7_DAYS" as const,
      },
      {
        id: "LAST_MONTH",
        label: "Last month",
        kind: "filterType" as const,
        filterType: "LAST_MONTH" as const,
      },
      {
        id: "LAST_3_MONTHS",
        label: "Last 3 months",
        kind: "filterType" as const,
        filterType: "LAST_3_MONTHS" as const,
      },
    ];
  }, []);

  function applyPreset(presetId: string) {
    isSelectingRef.current = false;
    if (presetId === "ALL_TIME") {
      setDate(undefined);
      onChange({ filterType: "ALL_TIME", startDate: null, endDate: null });
      setOpen(false);
      return;
    }

    const preset = presets.find((p) => p.id === presetId);
    if (!preset) return;

    if (preset.kind === "filterType") {
      setDate(undefined);
      onChange({ filterType: preset.filterType, startDate: null, endDate: null });
      setOpen(false);
      return;
    }

    const range = preset.make();
    setDate({ from: range.from, to: range.to });
    onChange({ filterType: "ALL_TIME", startDate: toYMD(range.from), endDate: toYMD(range.to) });
    setOpen(false);
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(nextOpen) => {
        // Block closure if mid-selection (ref is synchronously up-to-date)
        if (!nextOpen && isSelectingRef.current) {
          return;
        }
        setOpen(nextOpen);
        if (nextOpen) {
          isSelectingRef.current = false;
          setDate(committedPresetRange);
        }
      }}
    >
      <Popover.Trigger asChild>
        <Button 
          variant="outline" 
          className="h-9 cursor-pointer border-border/50 bg-card/60 px-3 text-xs font-normal hover:bg-muted/50 gap-2 min-w-[210px] justify-between"
        >
          <div className="flex items-center gap-2">
            <CalendarIcon className="size-3.5 opacity-50" />
            {buttonLabel}
          </div>
          <ChevronDown className="size-3.5 opacity-40" />
        </Button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={8}
          onEscapeKeyDown={() => {
            isSelectingRef.current = false;
            setDate(committedPresetRange);
          }}
          onPointerDownOutside={(event) => {
            if (isSelectingRef.current) {
              event.preventDefault();
            }
          }}
          onFocusOutside={(event) => {
            if (isSelectingRef.current) {
              event.preventDefault();
            }
          }}
          onInteractOutside={(event) => {
            if (isSelectingRef.current) {
              event.preventDefault();
            }
          }}
          className={cn(
            "z-[60] w-auto overflow-hidden rounded-[14px] border border-border/40 bg-background p-0 shadow-xl shadow-black/5 outline-none"
          )}
        >
          <div className="flex">
            <div className="w-[140px] border-r border-border/40 bg-muted/10 p-2.5 pt-4 space-y-1">
              {presets.map((p) => {
                const isSelected =
                  (p.kind === "filterType" && filterType === p.filterType) ||
                  (p.kind === "custom" && startDate && endDate && startDate === toYMD(p.make().from) && endDate === toYMD(p.make().to));

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className={cn(
                      "w-full text-left rounded-md px-3 py-2 text-[13px] transition-colors font-medium cursor-pointer",
                      isSelected
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}

              <div className="pt-2 mt-2 border-t border-border/40">
                <button
                  type="button"
                  onClick={() => applyPreset("ALL_TIME")}
                  className="w-full text-left rounded-md px-3 py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="p-4">
              <Calendar
                className="border-0 p-0 pointer-events-auto"
                mode="range"
                numberOfMonths={2}
                selected={date}
                onSelect={applyCustomRange}
                defaultMonth={date?.from ?? committedPresetRange?.from}
              />
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

