import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Eye, MoreHorizontal, RefreshCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { LeadJob } from "@/lib/types";

interface CallHistoryRowActionsProps {
  job: LeadJob;
  onView: (job: LeadJob) => void;
}

export function CallHistoryRowActions({ job, onView }: CallHistoryRowActionsProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem className="gap-2 text-sm" onClick={() => onView(job)}>
          <Eye className="h-3.5 w-3.5" /> View Details
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-2 text-sm"
          onClick={() => toast.success(`Retrying steps for ${job.name}`)}
        >
          <RefreshCcw className="h-3.5 w-3.5" /> Retry Failed
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-2 text-sm text-destructive focus:text-destructive"
          onClick={() => toast.error(`Lead ${job.name} removed`)}
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
