import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { XCircle, Trash2, ChevronRight, AlertTriangle, Loader2 } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface Campaign {
  id: string;
  name: string;
  status: string;
  total_leads: number;
  completed_leads: number;
  failed_leads: number;
  agent_name: string;
  agent_id: any;
  concurrency_limit: number;
  created_at: string;
}

interface CampaignListTableProps {
  campaigns: Campaign[];
  isLoading: boolean;
  statusMeta: Record<string, { label: string; className: string }>;
  onDelete?: (id: string) => void;
}

export function CampaignListTable({
  campaigns,
  isLoading,
  statusMeta,
  onDelete,
}: CampaignListTableProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [targetCampaign, setTargetCampaign] = useState<{ id: string; name: string } | null>(null);

  const confirmDelete = (id: string, name: string) => {
    setTargetCampaign({ id, name });
    setIsDeleteDialogOpen(true);
  };

  async function handleDelete() {
    if (!targetCampaign) return;
    const { id } = targetCampaign;

    try {
      setDeletingId(id);
      setIsDeleteDialogOpen(false);
      const res = await fetch(`/api/campaigns/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete campaign");

      toast.success("Campaign deleted successfully");
      if (onDelete) onDelete(id);
    } catch (err) {
      console.error("[CampaignListTable] Delete Error:", err);
      toast.error("Failed to delete campaign");
    } finally {
      setDeletingId(null);
      setTargetCampaign(null);
    }
  }

  return (
    <>
      <div className="rounded-lg border border-border/50 bg-card/40 backdrop-blur-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 bg-muted/30">
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3 w-8">
                  <input type="checkbox" className="rounded" />
                </th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3">
                  Name
                </th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3">
                  Status
                </th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3">
                  Bot
                </th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3 min-w-[180px]">
                  Progress
                </th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3">
                  Concurrent
                </th>
                <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider px-4 py-3">
                  Created
                </th>
                <th className="px-4 py-3 w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-muted/40 rounded w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : campaigns.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-16 text-center text-muted-foreground"
                  >
                    No campaigns match your filters.
                  </td>
                </tr>
              ) : (
                campaigns.map((campaign) => {
                  const total = campaign.total_leads || 0;
                  const completed = campaign.completed_leads || 0;
                  const failed = campaign.failed_leads || 0;
                  const pct =
                    total > 0 ? Math.round((completed / total) * 100) : 0;
                  const meta = statusMeta[campaign.status] || {
                    label: campaign.status,
                    className: "bg-muted",
                  };

                  return (
                    <tr
                      key={campaign.id}
                      className="hover:bg-muted/10 transition-colors group cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          className="rounded"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/campaigns/${campaign.id}`}
                          className="font-medium hover:text-primary transition-colors flex items-center gap-1 group-hover:text-primary"
                        >
                          {campaign.name}
                          <ChevronRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="outline"
                          className={`text-xs ${meta.className}`}
                        >
                          {meta.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {campaign.agent_name ||
                          `Agent ${campaign.agent_id}`}
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {completed}/{total}
                            </span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary transition-all duration-700 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex gap-3 text-[10px] text-muted-foreground">
                            <span className="flex items-center gap-0.5 text-red-400">
                              <XCircle className="h-2.5 w-2.5" /> Not Reached:{" "}
                              {failed}
                            </span>
                            <span>Pending: {total - completed - failed}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center text-sm font-medium">
                        {campaign.concurrency_limit || 1}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {format(
                          new Date(campaign.created_at),
                          "MM/dd/yyyy HH:mm",
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-red-400"
                          disabled={deletingId === campaign.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            confirmDelete(campaign.id, campaign.name);
                          }}
                        >
                          {deletingId === campaign.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[420px] bg-card/95 backdrop-blur-xl border-border/40 shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-4 mb-2">
              <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-destructive" />
              </div>
              <div className="space-y-0.5">
                <DialogTitle className="text-lg font-bold tracking-tight">Delete Campaign</DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  This action is permanent and cannot be undone.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          
          <div className="py-4">
            <p className="text-sm text-foreground/80 leading-relaxed">
              Are you sure you want to delete <span className="font-bold text-foreground">"{targetCampaign?.name}"</span>? 
              All associated leads, activities, and logs for this campaign will be permanently removed from our platform and Omnidimension.
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="ghost"
              onClick={() => setIsDeleteDialogOpen(false)}
              className="h-10 text-xs font-semibold hover:bg-muted/50"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              className="h-10 text-xs font-bold px-6 shadow-lg shadow-destructive/20"
            >
              Delete Campaign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
