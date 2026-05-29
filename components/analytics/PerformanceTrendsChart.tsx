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
  light: "#58C4D5",
  dark: "#137382",
};

const performanceChartConfig = {
  sentiments: { label: "Sentiments", color: COLORS.primary },
  objectiveHandling: { label: "Objective Handling", color: COLORS.light },
  scriptDeviation: { label: "Script Deviation", color: COLORS.dark },
} satisfies ChartConfig;

interface PerformanceTrendsChartProps {
  data: {
    name: string;
    sentiments: number;
    objectiveHandling: number;
    scriptDeviation: number;
  }[];
}

export function PerformanceTrendsChart({ data }: PerformanceTrendsChartProps) {
  return (
    <Card className="border-border/40 bg-card/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-[10px] font-bold uppercase tracking-widest">
          Performance Trends
        </CardTitle>
        <CardDescription className="text-[9px] uppercase tracking-tight">
          Agent quality metrics
        </CardDescription>
      </CardHeader>
      <CardContent className="h-[300px]">
        <ChartContainer config={performanceChartConfig} className="h-full w-full">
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
              dataKey="name"
              fontSize={9}
              stroke="hsl(var(--muted-foreground))"
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              className="font-bold uppercase"
              tickFormatter={(value) => {
                const date = new Date(value);
                if (isNaN(date.getTime())) return value;
                return date.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                });
              }}
            />
            <YAxis
              fontSize={9}
              stroke="hsl(var(--muted-foreground))"
              axisLine={false}
              tickLine={false}
              domain={[0, 100]}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend
              content={<ChartLegendContent />}
              className="text-[9px] uppercase font-bold"
            />
            <Line
              type="monotone"
              dataKey="sentiments"
              stroke="var(--color-sentiments)"
              strokeWidth={2}
              dot={{ r: 3, fill: "var(--color-sentiments)" }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="objectiveHandling"
              stroke="var(--color-objectiveHandling)"
              strokeWidth={2}
              dot={{ r: 3, fill: "var(--color-objectiveHandling)" }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="scriptDeviation"
              stroke="var(--color-scriptDeviation)"
              strokeWidth={2}
              dot={{ r: 3, fill: "var(--color-scriptDeviation)" }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
