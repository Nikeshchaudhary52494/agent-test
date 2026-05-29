import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Users,
  PhoneCall,
  TrendingUp,
  RefreshCcw,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AnalyticsSummary } from "@/lib/types";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const ICON_MAP = { Users, PhoneCall, TrendingUp, RefreshCcw } as const;

type AnalyticsStatsProps = {
  summary: AnalyticsSummary;
};

export function AnalyticsStats({ summary }: AnalyticsStatsProps) {
  const stats = [
    {
      title: "Total Leads",
      value: summary.total_leads.toLocaleString(),
      subtext: "Across selected range",
      helper: "",
      icon: "Users",
      tooltip: "The total number of leads imported or created in this time period.",
    },
    {
      title: "Calls Made",
      value: summary.calls_made.toLocaleString(),
      subtext: "Across selected range",
      helper: ``,
      icon: "PhoneCall",
      tooltip: "The number of automated calls successfully initiated by the agent.",
    },
    {
      title: "Completion Rate",
      value: `${summary.completion_rate.toFixed(1)}%`,
      subtext: `${summary.failed_calls.toLocaleString()} failed calls`,
      helper: "",
      icon: "TrendingUp",
      tooltip: "The percentage of calls that reached a definitive end state without failing.",
    },
    {
      title: "Needs Retry",
      value: summary.needs_retry.toLocaleString(),
      subtext: "",
      helper: `${Math.floor(summary.avg_duration_seconds)}s avg duration`,
      icon: "RefreshCcw",
      tooltip: "Calls that failed (e.g. busy, unreachable) and may require a retry.",
    },
  ] as const;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat, i) => {
        const Icon = ICON_MAP[stat.icon as keyof typeof ICON_MAP];

        return (
          <Card
            key={stat.title}
            className={cn(
              "group border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up",
              "hover:border-primary/30 hover:shadow-sm transition-all duration-300",
              `stagger-${i + 1}`
            )}
          >
            <CardHeader className="space-y-1 p-4 pb-1">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    {stat.title}
                  </CardTitle>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 text-muted-foreground/70">
                  <TooltipProvider>
                    <Tooltip delayDuration={300}>
                      <TooltipTrigger className="cursor-help transition-colors hover:text-foreground">
                        <Info className="h-4 w-4 opacity-80 hover:opacity-100 transition-opacity" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="max-w-[200px] text-xs">{stat.tooltip}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  {Icon && <Icon className="size-4 opacity-40" />}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-1 p-4 pt-0">
              <p className="text-2xl font-semibold tracking-tight">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.subtext}</p>
              <p className="text-xs text-muted-foreground">{stat.helper}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
