"use client";

import React from "react";
import { PieChart, Pie, Cell } from "recharts";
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
  type ChartConfig,
} from "@/components/ui/chart";

const COLORS = {
  primary: "#1DAFC6",
  light: "#58C4D5",
  dark: "#137382",
  extraLight: "#93D9E4",
};

const intentChartConfig = {
  high: { label: "High Intent", color: COLORS.primary },
  medium: { label: "Medium Intent", color: COLORS.light },
  low: { label: "Low Intent", color: COLORS.extraLight },
} satisfies ChartConfig;

interface IntentDistributionChartProps {
  data: { name: string; value: number }[];
}

export function IntentDistributionChart({ data }: IntentDistributionChartProps) {
  return (
    <Card className="lg:col-span-4 border-border/40 bg-card/30 flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle className="text-[10px] font-bold uppercase tracking-widest">
          Intent Distribution
        </CardTitle>
        <CardDescription className="text-[9px] uppercase tracking-tight">
          Relative to selection
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        <ChartContainer
          config={intentChartConfig}
          className="mx-auto aspect-square max-h-[250px]"
        >
          <PieChart>
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              labelLine={true}
              label={({ payload, ...props }) => (
                <text
                  cx={props.cx}
                  cy={props.cy}
                  x={props.x}
                  y={props.y}
                  textAnchor={props.textAnchor}
                  dominantBaseline="central"
                  fill="hsl(var(--foreground))"
                  fontSize={10}
                  fontWeight="bold"
                >
                  {payload.value}
                </text>
              )}
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={
                    index === 0
                      ? COLORS.primary
                      : index === 1
                      ? COLORS.light
                      : COLORS.extraLight
                  }
                  stroke="hsl(var(--background))"
                  strokeWidth={2}
                />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
