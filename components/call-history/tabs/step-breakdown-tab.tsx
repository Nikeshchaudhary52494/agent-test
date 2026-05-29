import { AlertCircle, Clock } from "lucide-react";
import { StatusBadge, STATUS_CONFIG } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import { STEP_DEFS } from "@/lib/step-defs";
import type { LeadJob } from "@/lib/types";

interface StepBreakdownTabProps {
  lead: LeadJob;
}

export function StepBreakdownTab({ lead }: StepBreakdownTabProps) {
  return (
    <div className="space-y-2">
      {STEP_DEFS.map((def, idx) => {
        const stepData   = lead[def.key];
        const stepStatus = stepData.status;
        const scfg       = STATUS_CONFIG[stepStatus];

        return (
          <div key={def.key}>
            <div className={cn(
              "flex items-start gap-3 rounded-lg border p-3 transition-colors",
              stepStatus === "completed" ? "border-emerald-400/20 bg-emerald-400/5" :
              stepStatus === "failed"    ? "border-red-400/20 bg-red-400/5" :
              stepStatus === "calling"   ? "border-amber-400/20 bg-amber-400/5" :
              "border-border/40 bg-muted/10"
            )}>
              <div className={cn(
                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
                scfg.className.split(" ").slice(-1)
              )}>
                <def.icon className={cn(
                  "h-3.5 w-3.5",
                  stepStatus === "completed" ? "text-emerald-400" :
                  stepStatus === "failed"    ? "text-red-400" : "text-muted-foreground"
                )} />
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{def.label}</span>
                  <StatusBadge status={stepStatus} size="xs" />
                </div>

                {"timestamp" in stepData && stepData.timestamp && (
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />{stepData.timestamp}
                  </p>
                )}

                {def.key === "call" && "duration" in stepData && stepData.duration && (
                  <p className="text-[11px] text-muted-foreground">Duration: {stepData.duration}</p>
                )}

                {"error" in stepData && stepData.error && (
                  <div className="flex items-start gap-1.5 mt-1 rounded-md border border-red-400/20 bg-red-400/5 px-2 py-1.5">
                    <AlertCircle className="h-3 w-3 text-red-400 shrink-0 mt-0.5" />
                    <p className="text-[11px] text-red-400 font-mono break-words">{stepData.error}</p>
                  </div>
                )}
              </div>
            </div>

            {idx < STEP_DEFS.length - 1 && (
              <div className="ml-5 w-px h-2 bg-border/40" />
            )}
          </div>
        );
      })}
    </div>
  );
}
