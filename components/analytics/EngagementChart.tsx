"use client";

import React from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";

const COLORS = {
  primary: "#1DAFC6",
  dark: "#137382",
};

const engagementChartConfig = {
  calls: { label: "Calls", color: COLORS.primary },
} satisfies ChartConfig;

interface EngagementChartProps {
  data: { day: string; calls: number }[];
}

export function EngagementChart({ data }: EngagementChartProps) {
  return (
    <Card className="lg:col-span-6 border-border/40 bg-card/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-[10px] font-bold uppercase tracking-widest">
          Call Engagement
        </CardTitle>
        <CardDescription className="text-[9px] uppercase tracking-tight">
          Daily call volume trend
        </CardDescription>
      </CardHeader>
      <CardContent className="h-[250px]">
        <ChartContainer config={engagementChartConfig} className="h-full w-full">
          <LineChart
            data={data}
            margin={{ top: 20, right: 10, left: -20, bottom: 0 }}
          >
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 3"
              stroke="hsl(var(--border))"
              opacity={0.3}
            />
            <XAxis
              dataKey="day"
              fontSize={9}
              stroke="hsl(var(--muted-foreground))"
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              className="font-bold uppercase"
            />
            <YAxis
              fontSize={9}
              stroke="hsl(var(--muted-foreground))"
              axisLine={false}
              tickLine={false}
            />
            <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
            <ChartLegend
              content={<ChartLegendContent />}
              className="text-[9px] uppercase font-bold"
            />
            <Line
              type="monotone"
              dataKey="calls"
              stroke="var(--color-calls)"
              strokeWidth={2}
              dot={{ r: 3, fill: "var(--color-calls)" }}
            />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
