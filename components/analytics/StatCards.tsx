"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PhoneCall, Coins, CheckCircle2, PhoneOff } from "lucide-react";
import { formatBalanceToCurrency } from "@/lib/billing/format";
import type { BalanceAnalyticsSummary } from "@/lib/types";

interface StatCardsProps {
  dashboardData: any;
  balanceSummary: BalanceAnalyticsSummary | null;
  isFetchingBalance: boolean;
  getComparisonLabel: () => string;
}

export function StatCards({
  dashboardData,
  balanceSummary,
  isFetchingBalance,
  getComparisonLabel,
}: StatCardsProps) {
  const stats = [
    { title: "Total Calls", value: dashboardData.summary.totalCalls, icon: PhoneCall },
    {
      title: "Balance",
      value: balanceSummary
        ? formatBalanceToCurrency(balanceSummary.remaining_balance)
        : isFetchingBalance
        ? "..."
        : "—",
      icon: Coins,
    },
    { title: "Picked Up", value: dashboardData.summary.pickedUp, icon: CheckCircle2 },
    { title: "RnR", value: dashboardData.summary.rnr, icon: PhoneOff },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat, i) => (
        <Card
          key={i}
          className="border-border/40 bg-card/30 transition-all duration-300 hover:border-foreground/20"
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {stat.title}
            </CardTitle>
            <stat.icon className="size-3.5 text-muted-foreground/60" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tighter">
              {typeof stat.value === "number"
                ? Math.round(stat.value).toLocaleString()
                : stat.value}
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <div className="size-1.5 rounded-full bg-[#1DAFC6]/40" />
              <span className="text-[9px] text-muted-foreground/60 font-medium uppercase tracking-tight">
                {getComparisonLabel()}
              </span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
