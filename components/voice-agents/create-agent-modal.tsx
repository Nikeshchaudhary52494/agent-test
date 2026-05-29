"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { type Agent } from "@/components/voice-agents/voice-agents-list";

type CreateAgentModalProps = {
  onAgentCreated: (agent: Agent) => void;
};

export function CreateAgentModal({ onAgentCreated }: CreateAgentModalProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("Hello! How can I help you today?");
  const [persona, setPersona] = useState("You are a professional and helpful voice assistant.");
  const [mainTask, setMainTask] = useState("Your task is to assist users with their inquiries.");

  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleCreate() {
    if (!name.trim()) {
      toast.error("Please enter an agent name.");
      return;
    }

    try {
       setIsSubmitting(true);
       const response = await fetch("/api/voice-agents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            name: name.trim(), 
            welcomeMessage: welcomeMessage.trim(),
            persona: persona.trim(),
            mainTask: mainTask.trim()
          })
       });

       if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || "Failed to provision new voice agent");
       }

       const newAgent: Agent = await response.json();
       onAgentCreated(newAgent);
       toast.success("Agent created successfully!");
       setOpen(false);
       setName("");
       setWelcomeMessage("Hello! How can I help you today?");
       setPersona("You are a professional and helpful voice assistant.");
       setMainTask("Your task is to assist users with their inquiries.");
    } catch (e: any) {
       toast.error(e.message || "Something went wrong.");
    } finally {
       setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="h-9 bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black">
          Create Agent
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create New Agent</DialogTitle>
          <DialogDescription>
            Configure the base personality and greeting for your new voice agent.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 py-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Agent Name</Label>
            <Input
              id="name"
              placeholder="e.g. Sales Qualification"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="welcome" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Initial Greeting</Label>
            <Input
              id="welcome"
              placeholder="The first thing the agent says..."
              value={welcomeMessage}
              onChange={(e) => setWelcomeMessage(e.target.value)}
              className="h-10"
            />
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-2">
              <Label htmlFor="persona" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Agent Persona</Label>
              <textarea
                id="persona"
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Describe who the agent is..."
                value={persona}
                onChange={(e) => setPersona(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="task" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Main Objective</Label>
              <textarea
                id="task"
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="What should the agent achieve?"
                value={mainTask}
                onChange={(e) => setMainTask(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={isSubmitting} className="bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black shadow-sm px-8">
            {isSubmitting ? "Creating..." : "Create Agent"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
