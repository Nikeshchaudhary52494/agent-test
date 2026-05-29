import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { StepStatus } from "@/lib/types";

export const STATUS_CONFIG: Record<
  StepStatus,
  { label: string; className: string; dot: string }
> = {
  queued:    { label: "Queued",    className: "border-slate-400/40 text-slate-400 bg-slate-400/10",   dot: "bg-slate-400"  },
  calling:   { label: "Calling",   className: "border-amber-400/40 text-amber-400 bg-amber-400/10",   dot: "bg-amber-400 animate-pulse"  },
  completed: { label: "Completed", className: "border-emerald-400/40 text-emerald-400 bg-emerald-400/10", dot: "bg-emerald-400" },
  failed:    { label: "Failed",    className: "border-red-400/40 text-red-400 bg-red-400/10",         dot: "bg-red-400"    },
  skipped:   { label: "Skipped",   className: "border-muted-foreground/20 text-muted-foreground bg-muted/20", dot: "bg-muted-foreground" },
  pending:   { label: "Pending",   className: "border-blue-400/40 text-blue-400 bg-blue-400/10",      dot: "bg-blue-400"   },
  no_answer: { label: "No Answer", className: "border-slate-400/40 text-slate-400 bg-slate-400/10",   dot: "bg-slate-400"  },
  voicemail: { label: "Voicemail", className: "border-indigo-400/40 text-indigo-400 bg-indigo-400/10", dot: "bg-indigo-400" },
  needs_retry: { label: "Needs Retry", className: "border-orange-400/40 text-orange-400 bg-orange-400/10", dot: "bg-orange-400" },
  retry_scheduled: { label: "Retry Scheduled", className: "border-cyan-400/40 text-cyan-400 bg-cyan-400/10", dot: "bg-cyan-400" },
};

interface StatusBadgeProps {
  status: StepStatus;
  size?: "xs" | "sm" | "md";
  showDot?: boolean;
}

export function StatusBadge({ status, size = "sm", showDot = false }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  return (
    <Badge
      variant="outline"
      className={cn(
        "capitalize font-medium",
        cfg.className,
        size === "xs" && "text-[10px] px-1.5 py-0 h-4",
        size === "sm" && "text-xs px-2 py-0.5",
        size === "md" && "text-sm px-2.5 py-1"
      )}
    >
      {showDot && (
        <span className={cn("mr-1.5 h-1.5 w-1.5 rounded-full inline-block", cfg.dot)} />
      )}
      {cfg.label}
    </Badge>
  );
}
