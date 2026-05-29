import React from "react";
import {
  ActivitySquare,
  CheckCircle2,
  PhoneCall,
  Clock,
  ArrowUpRight,
  Target,
  BarChart3,
  CircleDollarSign,
  XCircle,
  HelpCircle
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface StatCardProps {
  label: string;
  value: string | number;
  description?: string;
  icon: any;
  color: string;
  info?: string;
}

import { Card, CardContent } from "@/components/ui/card";

function StatCard({ label, value, description, icon: Icon, color, info }: StatCardProps) {
  return (
    <Card className="bg-card/60 border-border/50">
      <CardContent className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">{label}</span>
          <Icon className={`h-4 w-4 ${color.replace('bg-', 'text-')}`} />
        </div>
        <div className="text-3xl font-bold tracking-tight">{value}</div>
        {description && (
          <p className="text-[10px] text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  );
}

interface CampaignStatsProps {
  total: number;
  completed: number;
  failed: number;
  completionRate: number;
  campaign?: any;
}

export function CampaignStats({ total, completed, failed, completionRate, campaign }: CampaignStatsProps) {
  const pending = total - (completed + failed);
  const cost = campaign?.total_spent || 0;

  return (
    <div className="space-y-8">
      {/* Campaign Overview Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 px-1">
          <BarChart3 className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold tracking-tight uppercase text-foreground">Campaign Overview</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Calls to Dispatch"
            value={total}
            description="Campaign target"
            icon={Target}
            color="bg-primary"
            info="The total number of leads queued for this campaign."
          />
          <StatCard
            label="Total Calls Made"
            value={completed + failed}
            description="Attempts made"
            icon={PhoneCall}
            color="bg-blue-500"
            info="Total number of call attempts performed so far."
          />
          <StatCard
            label="Calls Picked Up"
            value={completed}
            description={`${completionRate}% pickup rate`}
            icon={ArrowUpRight}
            color="bg-emerald-500"
            info="Calls that were successfully answered and handled by the AI."
          />
          <StatCard
            label="Total Call Cost"
            value={`₹${cost.toFixed(2)}`}
            description="Campaign cost"
            icon={CircleDollarSign}
            color="bg-amber-500"
            info="Estimated cost based on AI processing and telephony minutes."
          />
        </div>
      </div>

      {/* Campaign Outcomes Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 px-1">
          <ActivitySquare className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold tracking-tight uppercase text-foreground">Campaign Outcomes</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Completed Calls"
            value={completed}
            description="High engagement"
            icon={CheckCircle2}
            color="bg-emerald-500"
          />
          <StatCard
            label="No/Low Interaction"
            value={0}
            description="No or Minimal engagement"
            icon={PhoneCall}
            color="bg-amber-500"
          />
          <StatCard
            label="Pending Calls"
            value={pending}
            description={`${Math.round((pending / total) * 100) || 0}% remaining`}
            icon={Clock}
            color="bg-blue-500"
          />
          <div className="rounded-xl border border-border/50 bg-card/40 p-5 space-y-4 hover:border-border/80 transition-all group relative overflow-hidden">
             <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-red-500 bg-opacity-10">
                  <XCircle className="h-4 w-4 text-red-500" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground group-hover:text-foreground transition-colors">Not Reachable</span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2">
                <div className="text-center">
                  <div className="text-lg font-bold">{failed}</div>
                  <div className="text-[9px] text-muted-foreground uppercase font-bold">No-ans</div>
                </div>
                <div className="text-center border-x border-border/30">
                  <div className="text-lg font-bold">0</div>
                  <div className="text-[9px] text-muted-foreground uppercase font-bold">Busy</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold">0</div>
                  <div className="text-[9px] text-muted-foreground uppercase font-bold">Failed</div>
                </div>
              </div>
          </div>
        </div>
      </div>
    </div>
  );
}
