import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BarChart3, Phone, Edit2 } from "lucide-react";
import { format } from "date-fns";

interface CampaignInfoCardProps {
  campaign: any;
  onEditConcurrency: () => void;
}

export function CampaignInfoCard({ campaign, onEditConcurrency }: CampaignInfoCardProps) {
  return (
    <Card className="bg-card/60 border-border/50 relative overflow-hidden">
      <div className="absolute top-4 right-4">
        <Badge
          variant="secondary"
          className={`uppercase text-[10px] px-2 py-0.5 font-bold border ${
            campaign.status === "completed"
              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
              : campaign.status === "running"
                ? "bg-blue-500/10 text-blue-400 border-blue-400/20"
                : "bg-muted/50 text-muted-foreground border-border/50"
          }`}
        >
          {campaign.status}
        </Badge>
      </div>

      <CardContent className="p-6">
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              {campaign.name}
            </h2>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="space-y-1">
              <p className="text-xs uppercase font-medium text-muted-foreground">
                Bot
              </p>
              <p className="text-sm font-medium flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                {campaign.agent_name || "Unknown Agent"}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase font-medium text-muted-foreground">
                Representative Number
              </p>
              <div className="text-sm font-medium flex items-center gap-2 font-mono">
                <Phone className="h-4 w-4 text-primary" />
                {campaign.outbound_numbers && campaign.outbound_numbers.length > 1 ? (
                  <div className="flex flex-col">
                    <span>Pool ({campaign.outbound_numbers.length} numbers)</span>
                    <span className="text-[10px] text-muted-foreground font-sans">
                      Rotate every {campaign.calls_per_number || 1} calls
                    </span>
                  </div>
                ) : (
                  <span>{campaign.representative_number || "+1 (555) 000-0000"}</span>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase font-medium text-muted-foreground">
                Created By
              </p>
              <p className="text-sm font-medium">
                {campaign.creator_name || "System Admin"}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase font-medium text-muted-foreground">
                Created On
              </p>
              <p className="text-sm font-medium">
                {format(new Date(campaign.created_at), "MMM d, yyyy HH:mm")}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase font-medium text-muted-foreground">
                Concurrent Calls
              </p>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold">
                  {campaign.concurrency_limit || 1}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={onEditConcurrency}
                >
                  <Edit2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
