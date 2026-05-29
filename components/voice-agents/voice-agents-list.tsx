"use client";

import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Trash,
  AlertTriangle,
  Loader2,
  MoreVertical,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { formatDistanceToNow, format } from "date-fns";

export type Agent = {
  id: string;
  name: string;
  language: string;
  llm: string;
  voice: string;
  kbFiles: number;
  search: string;
  postCall?: string;
  integrations?: string[];
  hasAdvancedExtraction?: boolean;
  hasAgentPerformance?: boolean;
  createdAt: string;
  updatedAt: string;
  status: "live" | "draft";
};

type VoiceAgentsListProps = {
  agents: Agent[];
  onAgentDeleted: (id: string) => void;
};

export function VoiceAgentsList({
  agents,
  onAgentDeleted,
}: VoiceAgentsListProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [targetAgent, setTargetAgent] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const router = useRouter();

  const confirmDelete = (id: string, name: string) => {
    setTargetAgent({ id, name });
    setIsDeleteDialogOpen(true);
  };

  async function handleDelete() {
    if (!targetAgent) return;
    const { id } = targetAgent;

    try {
      setDeletingId(id);
      setIsDeleteDialogOpen(false);
      const res = await fetch(`/api/voice-agents/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete agent");

      toast.success("Agent deleted successfully");
      onAgentDeleted(id);
    } catch (err) {
      console.error("[VoiceAgentsList] Delete Error:", err);
      toast.error("Failed to delete agent");
    } finally {
      setDeletingId(null);
      setTargetAgent(null);
    }
  }

  if (agents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-zinc-200 rounded-3xl bg-zinc-50/50">
        <p className="text-zinc-500 font-medium text-sm">
          No voice agents found.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {agents.map((agent, i) => (
          <div
            key={agent.id}
            onClick={() => router.push(`/voice-agents/${agent.id}`)}
            className={cn(
              "group relative flex flex-col bg-white border border-zinc-200 rounded-[2.5rem] p-8 shadow-sm hover:shadow-xl hover:border-zinc-300 transition-all duration-300 animate-fade-in cursor-pointer",
              `stagger-${Math.min(i + 1, 5)}`,
            )}
          >
            {/* Status Header */}
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-2">
                <div className={cn(
                  "w-2 h-2 rounded-full",
                  agent.status === "live" 
                    ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]" 
                    : "bg-zinc-400"
                )} />
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                  {agent.status}
                </span>
              </div>

              <div onClick={(e) => e.stopPropagation()}>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-full hover:bg-zinc-100 transition-colors"
                    >
                      <MoreVertical className="h-4 w-4 text-zinc-400" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="rounded-2xl p-2 border-zinc-200"
                  >
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        confirmDelete(agent.id, agent.name);
                      }}
                      className="flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer text-destructive focus:bg-destructive/10"
                    >
                      <Trash className="h-4 w-4" />
                      <span className="text-sm font-bold">Delete</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Agent Info */}
            <div className="flex-1">
              <h3 className="text-3xl font-extrabold text-zinc-900 tracking-tight group-hover:text-zinc-600 transition-colors mb-6">
                {agent.name.toLowerCase()}
              </h3>

              <div className="flex flex-wrap gap-2 mb-8">
                <Badge variant="outline" className="rounded-full px-3 py-1 bg-zinc-50 border-zinc-200 text-zinc-500 text-[10px] font-bold uppercase tracking-wider">
                  {agent.language}
                </Badge>
                <Badge variant="outline" className="rounded-full px-3 py-1 bg-zinc-50 border-zinc-200 text-zinc-500 text-[10px] font-bold uppercase tracking-wider">
                  {agent.llm}
                </Badge>
                <Badge variant="outline" className="rounded-full px-3 py-1 bg-zinc-50 border-zinc-200 text-zinc-500 text-[10px] font-bold uppercase tracking-wider">
                  {agent.voice}
                </Badge>
                {agent.search === "On" && (
                  <Badge variant="outline" className="rounded-full px-3 py-1 bg-emerald-50 border-emerald-100 text-emerald-600 text-[10px] font-bold uppercase tracking-wider">
                    Web Search
                  </Badge>
                )}
                {agent.postCall === "True" && (
                  <Badge variant="outline" className="rounded-full px-3 py-1 bg-blue-50 border-blue-100 text-blue-600 text-[10px] font-bold uppercase tracking-wider">
                    Post-Call
                  </Badge>
                )}
              </div>
            </div>

            {/* Footer Timestamps */}
            <div className="flex items-center justify-between pt-6 border-t border-zinc-100">
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-zinc-400 font-medium">
                  Edited at: {(() => {
                    const d = new Date(agent.updatedAt);
                    return isNaN(d.getTime()) ? "recently" : `${formatDistanceToNow(d)} ago`;
                  })()}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 items-end">
                <span className="text-[10px] text-zinc-400 font-medium">
                  Created at:{" "}
                  {(() => {
                    const d = new Date(agent.createdAt);
                    return isNaN(d.getTime()) ? "Just now" : format(d, "MMM d, yyyy • h:mm a");
                  })()}
                </span>
              </div>
            </div>

            {/* Delete Overlay Loading */}
            {deletingId === agent.id && (
              <div className="absolute inset-0 z-10 bg-white/60 backdrop-blur-[2px] rounded-[2.5rem] flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-zinc-900" />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[420px] bg-white border-zinc-200 rounded-[2rem] shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-4 mb-2">
              <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-destructive" />
              </div>
              <div className="space-y-0.5">
                <DialogTitle className="text-xl font-bold tracking-tight text-zinc-900">
                  Delete Agent
                </DialogTitle>
                <DialogDescription className="text-sm text-zinc-500">
                  This action is permanent and cannot be undone.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="py-6">
            <p className="text-sm text-zinc-600 leading-relaxed">
              Are you sure you want to delete{" "}
              <span className="font-bold text-zinc-900">
                "{targetAgent?.name}"
              </span>
              ? All associated configurations, and logs for this agent will be
              permanently removed.
            </p>
          </div>

          <DialogFooter className="gap-3 sm:gap-0">
            <Button
              variant="ghost"
              onClick={() => setIsDeleteDialogOpen(false)}
              className="h-12 rounded-xl text-sm font-semibold hover:bg-zinc-100"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              className="h-12 rounded-xl text-sm font-bold px-8 shadow-lg shadow-destructive/20"
            >
              Delete Agent
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
