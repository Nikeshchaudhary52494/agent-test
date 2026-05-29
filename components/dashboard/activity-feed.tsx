import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import type { AnalyticsRecentActivityItem } from "@/lib/types";

type ActivityFeedProps = {
  recent: AnalyticsRecentActivityItem[];
};

export function ActivityFeed({ recent }: ActivityFeedProps) {

  return (
    <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-6">
      <CardHeader className="pb-3 flex flex-row items-center gap-2">
        <Activity className="h-4 w-4 text-primary" />
        <CardTitle className="text-sm font-semibold">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <ol className="relative space-y-0 ml-1">
          {recent.map((job, i) => {
            return (
              <li
                key={job.id}
                className={cn(
                  "pb-4 last:pb-0 animate-fade-in",
                  `stagger-${Math.min(i + 1, 6)}`
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-tight truncate">{job.name}</p>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">{job.phone}</p>
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1">
                    <StatusBadge status={job.status} size="xs" />
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                      {job.last_updated}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
