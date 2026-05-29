"use client";

import { useState, useEffect } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { DrawerHeader } from "./drawer-header";
import { CallDetailsTab } from "./tabs/call-details-tab";
import { UserProfileTab } from "./tabs/user-profile-tab";
import { AgentPerformanceTab } from "./tabs/agent-performance-tab";
import { StepBreakdownTab } from "./tabs/step-breakdown-tab";
import type { LeadJob, StepStatus, TabId } from "@/lib/types";

function overallStatus(lead: LeadJob): StepStatus {
  return lead.call.status;
}

interface CallHistoryDrawerProps {
  lead: LeadJob | null;
  open: boolean;
  onClose: () => void;
}

export function CallHistoryDrawer({ lead, open, onClose }: CallHistoryDrawerProps) {
  const [tab, setTab] = useState<TabId>("call");
  const [isFetching, setIsFetching] = useState(false);

  useEffect(() => {
    if (open && lead) {
      setIsFetching(true);
      const timer = setTimeout(() => setIsFetching(false), 500);
      return () => clearTimeout(timer);
    }
  }, [open, lead]);

  if (!lead) return null;

  const status = overallStatus(lead);

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:!max-w-1/3 p-0 flex flex-col min-h-0 border-l border-border/60 bg-background"
      >
        <DrawerHeader lead={lead} status={status} tab={tab} onTabChange={setTab} />

        <ScrollArea className="flex-1 min-h-0">
          <div className="px-5 py-4 space-y-4">
            {isFetching ? (
              <div className="space-y-6 animate-pulse">
                <div className="grid grid-cols-3 gap-3">
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                </div>
                <div className="space-y-3 pt-4">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-32 w-full rounded-lg" />
                </div>
              </div>
            ) : (
              <>
                {tab === "call" && (
                  <CallDetailsTab
                    call={lead.call}
                    activityId={lead.rawMetadata.activityId as string | undefined}
                    extractedFields={lead.rawMetadata.extracted_fields as Record<string, unknown> | undefined}
                    advancedExtractedData={lead.rawMetadata.advanced_extracted_data as Record<string, unknown> | undefined}
                  />
                )}
                {tab === "profile" && (
                  <UserProfileTab 
                    data={lead.rawMetadata.extracted_fields as Record<string, any>} 
                    leadName={lead.name}
                    leadPhone={lead.phone}
                    agentId={lead.agentId}
                    hasAdvancedExtraction={lead.call.hasAdvancedExtraction}
                    activityId={lead.rawMetadata.activityId as string | undefined}
                    transcript={lead.call.transcript}
                  />
                )}
                {tab === "performance" && (
                  <AgentPerformanceTab 
                    data={lead.rawMetadata.advanced_extracted_data as Record<string, any>} 
                    agentId={lead.agentId}
                    hasAgentPerformance={lead.call.hasAgentPerformance}
                    activityId={lead.rawMetadata.activityId as string | undefined}
                    transcript={lead.call.transcript}
                  />
                )}
                {tab === "steps" && <StepBreakdownTab lead={lead} />}
              </>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
