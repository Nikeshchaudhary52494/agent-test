"use client";

import { useEffect, useState } from "react";
import {
  Wallet,
  CreditCard,
  ArrowUpRight,
  Plus,
  TrendingUp,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { BalanceAnalyticsSummary } from "@/lib/types";
import { formatBalanceToCurrency } from "@/lib/billing/format";
import { cn } from "@/lib/utils";

export function WalletDropdown() {
  const [summary, setSummary] = useState<BalanceAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchSummary() {
      try {
        const res = await fetch("/api/analytics/summary");
        if (res.ok) {
          const payload = await res.json();
          setSummary(payload.data);
        }
      } catch (err) {
        console.error("Failed to fetch wallet summary:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchSummary();
  }, []);

  if (loading || !summary) return null;

  const metrics = [
    {
      label: "Purchased Balance",
      value: summary.purchased_balance,
      icon: Wallet,
      subtext: "Lifetime total",
      color: "text-[#1DAFC6]",
      bgColor: "bg-[#1DAFC6]/10",
    },
    {
      label: "Balance Consumed",
      value: summary.consumed_balance,
      icon: CreditCard,
      subtext: "Total usage",
      color: "text-[#1DAFC6]",
      bgColor: "bg-[#1DAFC6]/10",
    },
    {
      label: "Daily Average",
      value: summary.avg_daily_balance_consumed,
      icon: TrendingUp,
      subtext: "Efficiency metric",
      color: "text-[#1DAFC6]",
      bgColor: "bg-[#1DAFC6]/10",
    },
  ];

  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button className="group flex items-center gap-3 px-3 py-1.5 rounded-xl bg-secondary/50 border border-border/50 hover:border-primary/30 hover:bg-secondary transition-all duration-200">
            <div className="flex items-center justify-center size-8 rounded-lg bg-background shadow-sm group-hover:scale-105 transition-transform">
              <Wallet className="size-4 text-primary" />
            </div>
            <div className="flex flex-col items-start leading-tight">
              <span className="text-[10px] font-medium text-muted-foreground">
                Balance
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {formatBalanceToCurrency(summary.remaining_balance)}
              </span>
            </div>
          </button>
        </TooltipTrigger>

        <TooltipContent
          align="end"
          sideOffset={12}
          className="max-w-xl w-100 p-5 bg-popover border-border/50 shadow-2xl rounded-2xl flex flex-col"
        >
          {/* Stats List */}
          <div className="p-3 space-y-0">
            {metrics.map((m, idx) => (
              <div key={m.label}>
                <div
                  className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/50 transition-colors group/item"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className={cn(
                        "size-10 shrink-0 rounded-xl flex items-center justify-center transition-colors",
                        m.bgColor,
                      )}
                    >
                      <m.icon className={cn("size-5", m.color)} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold text-zinc-900 truncate">
                        {m.label}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-tight truncate">
                        {m.subtext}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-4">
                    <p className="text-sm font-bold text-zinc-900 tabular-nums">
                      {formatBalanceToCurrency(m.value)}
                    </p>
                  </div>
                </div>
                {idx < metrics.length - 1 && (
                  <Separator className="bg-border/30 mx-3 w-auto" />
                )}
              </div>
            ))}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
