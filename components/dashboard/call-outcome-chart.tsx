import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, Info } from "lucide-react";
import type { AnalyticsOutcome } from "@/lib/types";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const OUTCOME_COLORS: Record<AnalyticsOutcome["label"], string> = {
  Interested: "#10b981", // Emerald 500
  Completed: "#34d399",  // Emerald 400
  "No Answer": "#fbbf24",
  Failed: "#f87171",
  Voicemail: "#818cf8",
};

const OUTCOME_DESCRIPTIONS: Record<string, string> = {
  "Completed": "Total successful connections made by the system, covering all productive outcomes.",
  "Interested": "Leads who expressed clear intent, booked a meeting, or requested follow-up during the conversation.",
  "No Answer": "Calls that were successfully placed but didn't reach the lead.",
  "RNR": "Ringing No Response. Confirms the line is active and rang until timeout, but the lead was away.",
  "Failed": "Calls that couldn't be placed due to carrier errors, invalid formatting, or network drops.",
  "Voicemail": "The system detected a mailbox or recorded greeting instead of a live human."
};

type CallOutcomeChartProps = {
  outcomes: AnalyticsOutcome[];
  interestedCount: number;
};

export function CallOutcomeChart({ outcomes, interestedCount }: CallOutcomeChartProps) {
  const total = outcomes.reduce((s, d) => s + d.count, 0);
  const maxCount = Math.max(...outcomes.map((o) => o.count), 1);

  const segments = outcomes.map((seg) => ({
    ...seg,
    color: OUTCOME_COLORS[seg.label] ?? "#9ca3af",
    pct: total > 0 ? Math.round((seg.count / total) * 100) : 0,
  }));

  return (
    <TooltipProvider>
      <Card className="flex h-full flex-col border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-5">
        <CardHeader className="flex flex-row items-center justify-between p-4 pb-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="size-4 text-primary/70" />
            <CardTitle className="text-sm font-semibold">Call Outcome Breakdown</CardTitle>
          </div>
          <div className="rounded-md border border-border/50 bg-accent/40 px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
            <span className="mr-1 font-semibold text-foreground">{total}</span>
            Total Calls
          </div>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-center p-4 pt-2">
          {/* Table Header */}
          <div className="flex w-full items-center gap-4 px-1 mb-4 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
            <div className="w-[120px] sm:w-[140px] shrink-0">Outcome</div>
            <div className="flex-1">Spread</div>
            <div className="w-12 text-right">Total</div>
            <div className="w-12 text-right">%</div>
          </div>

          <div className="w-full space-y-4">
            {segments.map((seg) => {
              const isCompleted = seg.label === "Completed";
              const isNoAnswer = seg.label === "No Answer";
              const interestedPct = total > 0 ? Math.round((interestedCount / total) * 100) : 0;
              const rnrCount = isNoAnswer ? seg.count : 0;
              const rnrPct = total > 0 ? Math.round((rnrCount / total) * 100) : 0;

              return (
                <div key={seg.label} className="space-y-4">
                  {/* Parent Row */}
                  <div className="flex w-full items-center gap-4">
                    {/* Label Column */}
                    <div className="flex w-[120px] sm:w-[140px] shrink-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      <Tooltip>
                        <TooltipTrigger className="flex items-center gap-1.5 text-left">
                          <span className="truncate text-sm font-bold text-foreground">
                            {seg.label}
                          </span>
                          <Info className="size-3 text-muted-foreground/50" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-[200px] text-xs">
                          {OUTCOME_DESCRIPTIONS[seg.label] || seg.label}
                        </TooltipContent>
                      </Tooltip>
                    </div>

                    {/* Bar Column */}
                    <div className="flex-1">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted/30">
                        <div
                          className="h-full rounded-full transition-all duration-700 ease-out"
                          style={{
                            width: `${(seg.count / maxCount) * 100}%`,
                            backgroundColor: seg.label === "Completed" ? "#0bc4a0" : seg.color,
                          }}
                        />
                      </div>
                    </div>

                    {/* Total Count Column */}
                    <div className="w-12 text-right text-sm tabular-nums font-bold text-foreground">
                      {seg.count}
                    </div>

                    {/* Percentage Column */}
                    <div className="w-12 text-right text-sm tabular-nums text-muted-foreground">
                      {seg.pct}%
                    </div>
                  </div>

                  {/* Child Row (Interested for Completed) */}
                  {isCompleted && (
                    <div className="flex w-full items-center gap-4 -mt-2">
                      <div className="relative flex w-[120px] sm:w-[140px] shrink-0 items-center pl-4">
                        <div className="absolute left-[7px] top-[-10px] h-[22px] w-[18px]">
                          <svg width="18" height="22" viewBox="0 0 18 22" fill="none" className="overflow-visible">
                            <path d="M1 0V16H18" stroke="#ddd" strokeWidth="1.5" strokeLinecap="round" />
                          </svg>
                        </div>
                        <div className="flex items-center gap-2 ml-4">
                          <span className="h-2 w-2 shrink-0 rounded-full border-2 border-[#0bc4a0] bg-white" />
                          <Tooltip>
                            <TooltipTrigger className="flex items-center gap-1 text-left">
                              <span className="truncate text-[13px] font-medium text-[#666]">Interested</span>
                              <Info className="size-2.5 text-muted-foreground/40" />
                            </TooltipTrigger>
                            <TooltipContent className="max-w-[200px] text-xs">
                              {OUTCOME_DESCRIPTIONS["Interested"]}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="h-[6px] w-full overflow-hidden rounded-full bg-muted/20">
                          <div
                            className="h-full rounded-full transition-all duration-1000 ease-out"
                            style={{ width: `${(interestedCount / maxCount) * 100}%`, backgroundColor: "#52d4b8" }}
                          />
                        </div>
                      </div>
                      <div className="w-12 text-right text-xs tabular-nums text-[#777]">{interestedCount}</div>
                      <div className="w-12 text-right text-xs tabular-nums text-[#777]">{interestedPct}%</div>
                    </div>
                  )}

                  {/* Child Row (RNR for No Answer) */}
                  {isNoAnswer && (
                    <div className="flex w-full items-center gap-4 -mt-2">
                      <div className="relative flex w-[120px] sm:w-[140px] shrink-0 items-center pl-4">
                        <div className="absolute left-[7px] top-[-10px] h-[22px] w-[18px]">
                          <svg width="18" height="22" viewBox="0 0 18 22" fill="none" className="overflow-visible">
                            <path d="M1 0V16H18" stroke="#ddd" strokeWidth="1.5" strokeLinecap="round" />
                          </svg>
                        </div>
                        <div className="flex items-center gap-2 ml-4">
                          <span className="h-2 w-2 shrink-0 rounded-full border-2 border-[#fbbf24] bg-white" />
                          <Tooltip>
                            <TooltipTrigger className="flex items-center gap-1 text-left">
                              <span className="truncate text-[13px] font-medium text-[#666]">RNR</span>
                              <Info className="size-2.5 text-muted-foreground/40" />
                            </TooltipTrigger>
                            <TooltipContent className="max-w-[200px] text-xs">
                              {OUTCOME_DESCRIPTIONS["RNR"]}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="h-[6px] w-full overflow-hidden rounded-full bg-muted/20">
                          <div
                            className="h-full rounded-full transition-all duration-1000 ease-out"
                            style={{ width: `${(rnrCount / maxCount) * 100}%`, backgroundColor: "#fcd34d" }}
                          />
                        </div>
                      </div>
                      <div className="w-12 text-right text-xs tabular-nums text-[#777]">{rnrCount}</div>
                      <div className="w-12 text-right text-xs tabular-nums text-[#777]">{rnrPct}%</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
