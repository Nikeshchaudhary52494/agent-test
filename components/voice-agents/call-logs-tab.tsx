"use client";

import { useState, useEffect } from "react";
import { CallHistoryTable } from "@/components/call-history/call-history-table";
import type { AgentOption, FilterKey } from "@/lib/types";
import type { DateFilterType } from "@/lib/date-filter";

export default function CallLogsTab({ agentId }: { agentId: string }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("All");
  const [dateFilter, setDateFilter] = useState<DateFilterType>("ALL_TIME");
  const [agentOptions, setAgentOptions] = useState<AgentOption[]>([]);

  // Fetch agents just to have the label for the current agent if needed,
  // though CallHistoryTable primarily uses the ID for the API call.
  useEffect(() => {
    async function loadAgents() {
      try {
        const res = await fetch("/api/account/agents");
        if (res.ok) {
          const data = await res.json();
          setAgentOptions(data.agents || []);
        }
      } catch (err) {
        console.error("Failed to load agents in CallLogsTab:", err);
      }
    }
    loadAgents();
  }, []);

  return (
    <div className="pt-6 space-y-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-bold tracking-tight text-zinc-900">
          Test Sessions History
        </h3>
        <p className="text-xs text-zinc-500">
          Review transcripts, and performance for playground tests sessions.
        </p>
      </div>

      <div className="border border-zinc-200 rounded-[2rem] bg-white overflow-hidden shadow-sm">
        <div className="p-5">
          <CallHistoryTable
            search={search}
            filter={filter}
            selectedAgentId={agentId}
            dateFilter={dateFilter}
            agentOptions={agentOptions}
            onAgentChange={() => {}} // Read-only for this view
            mode="test"
          />
        </div>
      </div>
    </div>
  );
}
