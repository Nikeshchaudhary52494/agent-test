import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Database, MessageCircle, Mail, Hash, Layers } from "lucide-react";
import { INTEGRATION_STATS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const ICON_MAP = { Database, MessageCircle, Mail, Hash } as const;

export function IntegrationSuccessCards() {
  return (
    <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-6">
      <CardHeader className="pb-3 flex flex-row items-center gap-2">
        <Layers className="h-4 w-4 text-primary" />
        <CardTitle className="text-sm font-semibold">Integration Health</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        {INTEGRATION_STATS.map((intg) => {
          const Icon = ICON_MAP[intg.icon as keyof typeof ICON_MAP] ?? Database;
          const successRate = Math.round((intg.successes / intg.attempts) * 100);

          return (
            <div
              key={intg.name}
              className="rounded-lg border border-border/40 bg-muted/20 p-3 space-y-2.5 hover:border-border/70 transition-colors duration-150"
            >
              {/* Header */}
              <div className="flex items-center gap-2">
                <div className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md", intg.bg)}>
                  <Icon className={cn("h-3 w-3", intg.color)} />
                </div>
                <span className="text-xs font-semibold">{intg.name}</span>
              </div>

              {/* Progress bar */}
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[10px] text-muted-foreground">Success rate</span>
                  <span className={cn("text-[10px] font-bold", successRate >= 90 ? "text-emerald-400" : successRate >= 80 ? "text-amber-400" : "text-red-400")}>
                    {successRate}%
                  </span>
                </div>
                <div className="h-1 w-full rounded-full bg-muted/60 overflow-hidden">
                  <div
                    className={cn("h-full rounded-full", successRate >= 90 ? "bg-emerald-400" : successRate >= 80 ? "bg-amber-400" : "bg-red-400")}
                    style={{ width: `${successRate}%` }}
                  />
                </div>
              </div>

              {/* Numbers */}
              <div className="grid grid-cols-3 gap-1 text-center">
                <div>
                  <p className="text-xs font-bold tabular-nums">{intg.attempts}</p>
                  <p className="text-[9px] text-muted-foreground">Attempts</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-emerald-400 tabular-nums">{intg.successes}</p>
                  <p className="text-[9px] text-muted-foreground">Success</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-red-400 tabular-nums">{intg.failures}</p>
                  <p className="text-[9px] text-muted-foreground">Failed</p>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
