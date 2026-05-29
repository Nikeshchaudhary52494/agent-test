import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

/* ── Stat Cards Skeleton ─────────────────────────────────── */
export function StatsCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Card key={i} className="border-border/50 bg-card/60">
          <CardHeader className="space-y-1 p-4 pb-1">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-7 w-7 rounded-md" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1 p-4 pt-0">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-28" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ── Table Skeleton ──────────────────────────────────────── */
export function TableSkeleton({
  rows = 6,
  cols = 5,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <div className="rounded-xl border border-border/50 overflow-hidden bg-card/60">
      <div className="flex items-center gap-4 px-4 py-3 bg-muted/30 border-b border-border/50">
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className="h-3 flex-1 max-w-30" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, ri) => (
        <div
          key={ri}
          className="flex items-center gap-4 px-4 py-3.5 border-b border-border/30 last:border-0"
        >
          {Array.from({ length: cols }).map((_, ci) => (
            <Skeleton
              key={ci}
              className="h-4 flex-1"
              style={{
                maxWidth:
                  ci === 0 ? "140px" : ci === cols - 1 ? "80px" : "160px",
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ── Card Grid Skeleton ──────────────────────────────────── */
export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="border-border/50 bg-card/60">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-lg shrink-0" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-16" />
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-8 w-full rounded-md mt-2" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ── Activity Feed Skeleton ──────────────────────────────── */
export function ActivityFeedSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <Card className="border-border/50 bg-card/60">
      <CardHeader className="pb-3">
        <Skeleton className="h-5 w-32" />
      </CardHeader>
      <CardContent className="px-5 pb-5">
        <div className="space-y-4">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-start justify-between gap-3">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
              <div className="shrink-0 space-y-2 flex flex-col items-end">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* ── Funnel Skeleton ─────────────────────────────────────── */
export function FunnelSkeleton() {
  return (
    <Card className="border-border/50 bg-card/60">
      <CardHeader className="pb-4">
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent className="space-y-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-lg shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="flex justify-between">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-8" />
              </div>
              <Skeleton className="h-1.5 w-full rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-8 shrink-0" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/* ── Chart Skeleton ──────────────────────────────────────── */
export function ChartSkeleton() {
  return (
    <Card className="border-border/50 bg-card/60 h-full">
      <CardHeader className="pb-3">
        <Skeleton className="h-5 w-48" />
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <Skeleton className="w-44 h-44 rounded-full shrink-0" />
          <div className="flex-1 w-full space-y-6 pt-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-2.5 w-2.5 rounded-sm shrink-0" />
                <Skeleton className="h-3.5 w-20" />
                <div className="flex-1 flex gap-2">
                  <Skeleton className="h-1.5 flex-1 rounded-full my-auto" />
                  <Skeleton className="h-3.5 w-8" />
                  <Skeleton className="h-3.5 w-8" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ── Integration Health Skeleton ─────────────────────────── */
export function IntegrationHealthSkeleton() {
  return (
    <Card className="border-border/50 bg-card/60">
      <CardHeader className="pb-3">
        <Skeleton className="h-5 w-36" />
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-lg border border-border/40 p-3 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-6 rounded-md" />
              <Skeleton className="h-4 w-16" />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <Skeleton className="h-2 w-16" />
                <Skeleton className="h-2 w-6" />
              </div>
              <Skeleton className="h-1 w-full rounded-full" />
            </div>
            <div className="grid grid-cols-3 gap-1 px-1 pt-1">
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/* ── Full Dashboard Skeleton ───────────────────────────── */
export function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="border-border/40 bg-card/30">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="size-4" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* <StatsCardsSkeleton /> */}

      <div className="grid grid-cols-1 lg:grid-cols-10 gap-6">
        <div className="lg:col-span-4">
          <ChartSkeleton />
        </div>
        <div className="lg:col-span-6">
          <Card className="border-border/50 bg-card/60 h-full">
            <CardHeader>
              <Skeleton className="h-5 w-48" />
            </CardHeader>
            <CardContent className="h-62.5">
              <Skeleton className="h-full w-full" />
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/50 bg-card/60">
          <CardHeader>
            <Skeleton className="h-5 w-48" />
          </CardHeader>
          <CardContent className="h-75">
            <Skeleton className="h-full w-full" />
          </CardContent>
        </Card>
        <ActivityFeedSkeleton />
      </div>
    </div>
  );
}
