import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  ActivitySquare,
  Settings2,
  CalendarDays,
  RotateCcw,
  CheckCircle,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";

interface CampaignHeaderProps {
  campaign: any;
  onOpenWebhook: () => void;
  onOpenDialog: (dialog: "retry" | "reschedule" | "time" | "concurrency") => void;
  onComplete: () => void;
  onAddLeads: () => void;
}

export function CampaignHeader({
  campaign,
  onOpenWebhook,
  onOpenDialog,
  onComplete,
  onAddLeads,
}: CampaignHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <Link href="/campaigns">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Bulk Call Campaign Details
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {campaign.campaign_type !== "batch" && (
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={onOpenWebhook}
          >
            <ActivitySquare className="h-4 w-4" />
            API Upload
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={onAddLeads}
        >
          <UploadCloud className="h-4 w-4" />
          Add Leads
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => onOpenDialog("retry")}
        >
          <RotateCcw className="h-4 w-4" />
          Retry
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => onOpenDialog("reschedule")}
        >
          <Settings2 className="h-4 w-4" />
          Reschedule
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => onOpenDialog("time")}
        >
          <CalendarDays className="h-4 w-4" />
          Time Controls
        </Button>
        {campaign.status !== "completed" && (
          <Button
            size="sm"
            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={onComplete}
          >
            <CheckCircle className="h-4 w-4" />
            Mark Completed
          </Button>
        )}
      </div>
    </div>
  );
}
