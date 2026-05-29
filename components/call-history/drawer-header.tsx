"use client";

import { SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { StatusBadge, STATUS_CONFIG } from "@/components/shared/status-badge";
import { Clock, User, Phone as PhoneIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LeadJob, StepStatus, TabId } from "@/lib/types";

interface DrawerHeaderProps {
  lead: LeadJob;
  status: StepStatus;
  tab: TabId;
  onTabChange: (t: TabId) => void;
}

export function DrawerHeader({ lead, status, tab, onTabChange }: DrawerHeaderProps) {
  return (
    <SheetHeader className="px-5 pt-5 pb-4 border-b border-border/50 space-y-3 relative">
      <div className="flex items-start justify-between gap-4 pr-10">
        <div className="min-w-0 flex-1">
          <SheetTitle className="text-base font-semibold truncate">{lead.name}</SheetTitle>
          <SheetDescription className="flex items-center gap-1.5 mt-1">
            <PhoneIcon className="h-3 w-3" />
            <span className="font-mono text-xs">{lead.phone}</span>
          </SheetDescription>
        </div>
        <div className="shrink-0 pt-0.5">
          <StatusBadge status={status} size="sm" showDot />
        </div>
      </div>

      <div className="flex items-center gap-14 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><User className="h-3 w-3" />Lead Source: {lead.source.toUpperCase()}</span>
        <span>·</span>
        <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{lead.lastUpdated}</span>
      </div>

      <div className="flex gap-1 pt-1">
        {(["call", "profile", "performance", "steps"] as TabId[]).map((t) => (
          <button
            key={t}
            onClick={() => onTabChange(t)}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150",
              tab === t
                ? "bg-primary/15 text-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
            )}
          >
            {t === "call" ? "Call Details" : t === "profile" ? "Profile" : t === "performance" ? "Performance" : "Step Breakdown"}
          </button>
        ))}
      </div>
    </SheetHeader>
  );
}
