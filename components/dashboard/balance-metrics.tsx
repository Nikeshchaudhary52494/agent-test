import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock3, CreditCard, Gauge, Wallet, Info, TrendingUp } from "lucide-react";
import { BalanceAnalyticsSummary } from "@/lib/types";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface BalanceMetricsProps {
  summary: BalanceAnalyticsSummary | null;
}

function formatBalance(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export function BalanceMetrics({ summary }: BalanceMetricsProps) {
  if (!summary) return null;

  const metrics = [
    {
      title: "Purchased Balance",
      value: formatBalance(summary.purchased_balance),
      subtext: "LIFETIME TOTAL",
      icon: Wallet,
      tooltip: "The total amount of balance purchased for this account.",
    },
    {
      title: "Balance Consumed",
      value: formatBalance(summary.consumed_balance),
      subtext: "TOTAL USAGE",
      icon: CreditCard,
      tooltip: "The total amount consumed across all completed calls.",
    },
    {
      title: "Daily Average",
      value: formatBalance(summary.avg_daily_balance_consumed),
      subtext: "EFFICIENCY METRIC",
      icon: TrendingUp,
      tooltip: "The average amount consumed per day when calls were active.",
    },
  ] as const;

  return (
    <Card className="border-border/50 bg-card/60 backdrop-blur-sm shadow-xl">
      <CardContent className="p-6 space-y-8">
        {metrics.map((metric, index) => {
          const Icon = metric.icon;

          return (
            <div key={metric.title} className="flex items-center justify-between group">
              <div className="flex items-center gap-6">
                {/* Icon Wrapper - Unified Primary Theme */}
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-[#1DAFC6]/5 border border-[#1DAFC6]/10 transition-all duration-300 group-hover:bg-[#1DAFC6]/10 group-hover:scale-105">
                  <Icon className="w-6 h-6 text-[#1DAFC6]" />
                </div>

                {/* Title & Subtext */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="text-base font-bold tracking-tight text-foreground/90">{metric.title}</h4>
                    <TooltipProvider>
                      <Tooltip delayDuration={300}>
                        <TooltipTrigger className="cursor-help transition-colors hover:text-foreground">
                          <Info className="h-3 w-3 text-muted-foreground/40" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="max-w-[200px] text-[10px]">{metric.tooltip}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <p className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">{metric.subtext}</p>
                </div>
              </div>

              {/* Value */}
              <div className="text-right">
                <p className="text-2xl font-bold tracking-tighter text-foreground">
                  {metric.value}
                </p>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
