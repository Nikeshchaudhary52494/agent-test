import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GitMerge, ChevronRight, FileDown, PhoneCall, Database, MessageCircle } from "lucide-react";
import { FUNNEL_STEPS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const ICON_MAP = { FileDown, PhoneCall, Database, MessageCircle } as const;

export function ConversionFunnel() {
  const max = FUNNEL_STEPS[0].count;

  return (
    <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-5">
      <CardHeader className="pb-4 flex flex-row items-center gap-2">
        <GitMerge className="h-4 w-4 text-primary" />
        <CardTitle className="text-sm font-semibold">Conversion Funnel</CardTitle>
        <Badge variant="outline" className="ml-auto text-[10px] px-1.5 py-0 border-primary/30 text-primary bg-primary/10">
          Last 30 days
        </Badge>
      </CardHeader>

      <CardContent className="space-y-3">
        {FUNNEL_STEPS.map((step, i) => {
          const Icon = ICON_MAP[step.icon as keyof typeof ICON_MAP] ?? FileDown;
          const pct = Math.round((step.count / max) * 100);
          const isLast = i === FUNNEL_STEPS.length - 1;

          return (
            <div key={step.label}>
              {/* Step row */}
              <div className="flex items-center gap-3 group">
                {/* Icon */}
                <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", step.bg)}>
                  <Icon className={cn("h-3.5 w-3.5", step.color)} />
                </div>

                {/* Label + bar */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-foreground">{step.label}</span>
                    <span className="text-xs font-bold tabular-nums">{step.count.toLocaleString()}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted/50 overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all duration-700", step.bg.replace("/10", "/60"))}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Pct */}
                <span className="text-xs text-muted-foreground tabular-nums w-8 text-right shrink-0">{pct}%</span>
              </div>

              {/* Drop-off connector */}
              {!isLast && step.dropOff != null && (
                <div className="flex items-center gap-2 ml-4 my-1.5">
                  <div className="w-0.5 h-3 bg-border/50 ml-3" />
                  <ChevronRight className="h-3 w-3 text-muted-foreground/40 -ml-0.5" />
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0 border-red-400/30 text-red-400 bg-red-400/10"
                  >
                    −{step.dropOff}% drop-off
                  </Badge>
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
