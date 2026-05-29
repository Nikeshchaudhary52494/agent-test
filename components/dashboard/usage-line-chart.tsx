"use client";

import * as React from "react";
import { CartesianGrid, Dot, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";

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
import { DailyMetricPoint } from "@/lib/types";
import { cn } from "@/lib/utils";

const chartConfig = {
  balance_consumed: {
    label: "Balance Used",
    color: "var(--chart-1)",
  },
  calls_count: {
    label: "Calls Done",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

interface UsageLineChartProps {
  data: DailyMetricPoint[];
  isLoading?: boolean;
}

const series = [
  {
    key: "balance_consumed",
    valueKey: "balance_consumed",
    label: "Balance Used",
  },
  {
    key: "calls_count",
    valueKey: "calls_count",
    label: "Calls Done",
  },
] as const;

export function UsageLineChart({ data, isLoading }: UsageLineChartProps) {
  const [activeChart, setActiveChart] = React.useState<keyof typeof chartConfig>("balance_consumed");

  const chartData = React.useMemo(() => {
    if (data.length !== 1) return data;

    const onlyPoint = data[0];
    const previousDate = new Date(`${onlyPoint.date}T00:00:00`);
    previousDate.setDate(previousDate.getDate() - 1);
    const baselinePoint = {
      ...onlyPoint,
      balance_consumed: 0,
      calls_count: 0,
      total_duration_seconds: 0,
      avg_duration_seconds: 0,
      date: previousDate.toISOString().slice(0, 10),
      __synthetic: true,
    };

    return [baselinePoint, onlyPoint];
  }, [data]);

  const dateCount = chartData.length;
  const hasSinglePoint = data.length === 1;
  const xAxisInterval = React.useMemo(() => {
    if (dateCount <= 7) return 0;
    if (dateCount <= 16) return 1;
    if (dateCount <= 32) return 3;
    if (dateCount <= 62) return 6;
    return 10;
  }, [dateCount]);

  const yDomain = React.useMemo<[number, number] | undefined>(() => {
    const values = chartData.flatMap((point) => [point.balance_consumed, point.calls_count]);
    const maxValue = Math.max(...values, 0);

    if (maxValue <= 0) {
      return [0, 1];
    }

    const padding = Math.max(maxValue * 0.12, 1);
    return [0, Math.ceil(maxValue + padding)];
  }, [chartData]);



  if (!data?.length && !isLoading) {
    return (
      <Card className="flex h-[320px] w-full items-center justify-center border-border/50 bg-card/60">
        <p className="text-sm text-muted-foreground">No operational data strictly found for this timeline</p>
      </Card>
    );
  }

  return (
    <Card className="border-border/50 bg-card/60">
      <CardHeader className="flex items-center justify-between gap-4 border-b p-4">
        <div className="flex flex-1 flex-col justify-center gap-1">
          <CardTitle className="text-sm font-semibold">Usage Trends</CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Balance used and calls done across the active window
          </CardDescription>
        </div>
        <div className="inline-flex items-center rounded-md bg-muted p-1">
          {series.map(({ key }) => {
            const chart = key as keyof typeof chartConfig;

            return (
              <button
                key={chart}
                type="button"
                data-active={activeChart === chart}
                className={cn(
                  "rounded-md cursor-pointer px-3 py-1.5 text-xs transition-all duration-200",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                  activeChart === chart
                    ? "bg-background font-medium text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
                onClick={() => setActiveChart(chart)}
              >
                {chart === "balance_consumed" ? "Balance" : "Calls"}
              </button>
            );
          })}
        </div>
      </CardHeader>
      <CardContent className="relative p-4">
        {isLoading && (
          <div className="absolute inset-x-0 bottom-0 top-[1.5rem] z-20 flex items-center justify-center bg-card/10 backdrop-blur-[1px] animate-in fade-in duration-300">
            <div className="h-24 w-full animate-pulse bg-muted/20" />
          </div>
        )}
        <ChartContainer config={chartConfig} className={cn("aspect-auto h-[220px] w-full transition-opacity duration-300", isLoading && "opacity-40")}>
          <LineChart
            accessibilityLayer
            data={chartData}
            margin={{
              left: 4,
              right: 8,
              top: 12,
              bottom: 4,
            }}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            {hasSinglePoint ? (
              <ReferenceLine y={0} stroke="hsl(var(--border))" strokeDasharray="4 4" />
            ) : null}
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={20}
              interval={xAxisInterval}
              tickFormatter={(value) => {
                const date = new Date(value);
                return date.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                });
              }}
            />
            <YAxis hide domain={yDomain} allowDecimals={false} />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  className="w-[210px]"
                  formatter={(value, name, item) => (
                    <div className="flex flex-1 items-center justify-between gap-2 leading-none">
                      <div className="flex items-center gap-2">
                        <div
                          className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                          style={{
                            backgroundColor: item.color,
                          }}
                        />
                        <span className="text-muted-foreground whitespace-nowrap">
                          {name}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-0.5">
                        <span className="font-mono font-medium text-foreground tabular-nums">
                          {name === "Balance Used" ? `₹${Number(value ?? 0).toFixed(2)}` : Number(value ?? 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}
                  labelFormatter={(value) =>
                    new Date(value).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  }
                />
              }
            />
            {series.map(({ key, valueKey, label }) => {
              const color = chartConfig[key as keyof typeof chartConfig].color;
              const isActive = activeChart === key;

              return (
                <Line
                  key={key}
                  dataKey={valueKey}
                  name={label}
                  type="monotone"
                  stroke={color}
                  strokeOpacity={isActive ? 1 : 0.3}
                  strokeWidth={isActive ? 3 : 2}
                  connectNulls
                  animationDuration={300}
                  dot={false}
                  activeDot={(props) => (
                    <Dot
                      {...props}
                      r={4}
                      fill={color}
                      stroke="var(--background)"
                      strokeWidth={2}
                    />
                  )}
                />
              );
            })}
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
