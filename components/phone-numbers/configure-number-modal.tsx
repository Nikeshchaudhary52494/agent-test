"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Bot, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import type { PhoneNumber, AgentOption } from "@/lib/types";

interface ConfigureNumberModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  number: PhoneNumber | null;
  onSuccess: () => void;
}

export function ConfigureNumberModal({
  open,
  onOpenChange,
  number,
  onSuccess,
}: ConfigureNumberModalProps) {
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingAgents, setIsLoadingAgents] = useState(false);

  useEffect(() => {
    if (open) {
      fetchAgents();
      if (number?.assignedAgentIds?.[0]) {
        setSelectedAgentId(number.assignedAgentIds[0]);
      } else {
        setSelectedAgentId("");
      }
    }
  }, [open, number]);

  async function fetchAgents() {
    setIsLoadingAgents(true);
    try {
      const res = await fetch("/api/account/agents");
      if (!res.ok) throw new Error("Failed to fetch agents");
      const data = await res.json();
      setAgents(data.agents || []);
    } catch (err) {
      console.error(err);
      toast.error("Could not load agents");
    } finally {
      setIsLoadingAgents(false);
    }
  }

  async function handleSave() {
    if (!number || !selectedAgentId) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/phone-numbers/${number.id}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: selectedAgentId }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to assign agent");
      }

      toast.success("Agent assigned successfully");
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Assignment failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-125 p-0 overflow-hidden border border-border/50 bg-white dark:bg-zinc-950 shadow-xl">
        <div className="p-8 space-y-6">
          <DialogHeader className="space-y-1 relative">
            <DialogTitle className="text-xl font-semibold tracking-tight text-foreground">
              Configure Number
            </DialogTitle>
            <p className="text-sm text-muted-foreground font-medium">
              Assign an AI agent to handle calls for this phone line.
            </p>
          </DialogHeader>

          <div className="space-y-6 pt-2">
            <div className="space-y-2.5">
              <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground/80 ml-1">
                Phone Number
              </Label>
              <div className="h-12 rounded-md flex items-center px-4 border border-border/50 bg-muted/20 font-medium text-sm text-foreground/70">
                {number?.number}
              </div>
            </div>

            <div className="space-y-2.5">
              <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground/80 ml-1">
                Assign AI Agent
              </Label>

              <Select
                value={selectedAgentId}
                onValueChange={setSelectedAgentId}
                disabled={isLoadingAgents}
              >
                <SelectTrigger className="h-12 border-border/50 bg-white dark:bg-zinc-900 shadow-sm focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all text-sm px-4">
                  <SelectValue
                    placeholder={
                      isLoadingAgents ? "Loading agents..." : "Select an agent"
                    }
                  />
                </SelectTrigger>

                <SelectContent className="border-border/50 bg-white dark:bg-zinc-900 p-1 shadow-2xl">
                  {agents.map((agent) => (
                    <SelectItem
                      key={agent.id}
                      value={agent.id}
                      className="py-2.5 focus:bg-primary/5 cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Bot className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium text-sm">
                          {agent.name}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="px-8 py-5 bg-muted/10 flex items-center justify-end gap-3 border-t border-border/40">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-10 px-6 font-semibold text-sm border-border/50 hover:bg-muted/50 transition-all"
          >
            Cancel
          </Button>

          <Button
            onClick={handleSave}
            disabled={isSubmitting || !selectedAgentId}
            className="h-10 px-8 bg-black text-white dark:bg-white dark:text-black hover:opacity-90 font-semibold text-sm transition-all min-w-35 shadow-sm"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Save Assignment"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
