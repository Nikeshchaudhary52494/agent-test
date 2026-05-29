"use client";

import { useEffect, useState } from "react";
import { Bot } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TableSkeleton } from "@/components/shared/loading-skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  MoreVertical,
  ChevronDown,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  VoiceAgentsList,
  type Agent,
} from "@/components/voice-agents/voice-agents-list";
import { CreateAgentModal } from "@/components/voice-agents/create-agent-modal";

export default function AgentsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "live" | "draft">("all");

  const handleAgentCreated = (newAgent: Agent) => {
    setAgents((prev) => [newAgent, ...prev]);
  };

  const handleAgentDeleted = (id: string) => {
    setAgents((prev) => prev.filter((a) => a.id !== id));
  };

  useEffect(() => {
    async function loadAgents() {
      setIsLoading(true);
      try {
        const res = await fetch("/api/voice-agents");
        if (!res.ok) {
          throw new Error("HTTP error " + res.status);
        }

        const data = await res.json();
        setAgents(data.agents || []);
        setAccountId(data.accountId);
      } catch (err) {
        console.error("Failed to load agents:", err);
        toast.error("Error", { description: "Failed to load agents." });
      } finally {
        setIsLoading(false);
      }
    }

    loadAgents();
  }, []);

  // New User / Empty State Toast logic
  useEffect(() => {
    if (!isLoading && accountId && agents.length === 0) {
      const hasSeenToast = sessionStorage.getItem(
        "no_agents_welcome_" + accountId,
      );
      if (!hasSeenToast) {
        toast.info("No Agents Found", {
          description:
            "You haven't created any voice assistants yet. Start by creating your first agent.",
          position: "bottom-right",
          duration: 8000,
        });
        sessionStorage.setItem("no_agents_welcome_" + accountId, "true");
      }
    }
  }, [isLoading, accountId, agents.length]);

  const filteredAgents = agents.filter((agent) => {
    const matchesSearch = agent.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || agent.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="max-w-[1400px] mx-auto w-full space-y-8 p-6">
      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            Voice AI Assistants
          </h1>
          <p className="text-sm text-zinc-500">
            Manage, configure, and monitor your AI voice agents.
          </p>
        </div>

        <CreateAgentModal onAgentCreated={handleAgentCreated} />
      </div>

      {/* Search & Filter Controls */}
      <div className="flex flex-col sm:flex-row gap-4 items-center">
        <div className="relative flex-1 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 group-focus-within:text-zinc-900 transition-colors" />
          <Input 
            placeholder="Search agents..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11 pr-12 h-12 rounded-2xl border-zinc-200 bg-white/50 focus:bg-white transition-all shadow-sm"
          />
          <div className="absolute right-4 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded border border-zinc-200 bg-zinc-50 text-[10px] font-medium text-zinc-400 flex items-center gap-0.5">
            <span className="text-[8px]">⌘</span> F
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-12 px-5 rounded-2xl border-zinc-200 bg-white/50 flex items-center gap-3 text-sm font-medium text-zinc-700 hover:bg-white transition-all">
              <div className="flex -space-x-1">
                {(statusFilter === "all" || statusFilter === "live") && (
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                )}
                {(statusFilter === "all" || statusFilter === "draft") && (
                  <div className="w-2.5 h-2.5 rounded-full bg-zinc-400 border-2 border-white" />
                )}
              </div>
              <span className="capitalize">{statusFilter === "all" ? "All Status" : statusFilter}</span>
              <ChevronDown className="h-4 w-4 text-zinc-400" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[180px] rounded-2xl p-2 border-zinc-200 shadow-xl">
            <DropdownMenuItem 
              onClick={() => setStatusFilter("all")}
              className="flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer"
            >
              <div className="flex -space-x-1">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <div className="w-2 h-2 rounded-full bg-zinc-400" />
              </div>
              <span className="text-sm font-medium">All Status</span>
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => setStatusFilter("live")}
              className="flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer"
            >
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-sm font-medium">Live</span>
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => setStatusFilter("draft")}
              className="flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer"
            >
              <div className="w-2 h-2 rounded-full bg-zinc-400" />
              <span className="text-sm font-medium">Draft</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Main Content Section */}
      <div className="min-h-[400px]">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-[200px] rounded-3xl bg-zinc-100 animate-pulse" />
            ))}
          </div>
        ) : (
          <VoiceAgentsList
            agents={filteredAgents}
            onAgentDeleted={handleAgentDeleted}
          />
        )}
      </div>
    </div>
  );
}
