"use client";
import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users } from "lucide-react";
import { CallHistoryTable } from "@/components/call-history/call-history-table";
import { StatsCardsSkeleton } from "@/components/shared/loading-skeletons";
import { DateRangeDialog } from "@/components/shared/date-range-dialog";
import { CallHistoryFilterBar } from "@/components/call-history/call-history-filter-bar";
import type { AgentOption, FilterKey } from "@/lib/types";
import type { DateFilterType } from "@/lib/date-filter";

export default function CallHistoryPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState("all");
  const [dateFilter, setDateFilter] = useState<DateFilterType>("ALL_TIME");
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [summary, setSummary] = useState([
    { label: "Total", value: 0, color: "text-foreground" },
    { label: "Queued", value: 0, color: "text-foreground" },
    { label: "Completed", value: 0, color: "text-foreground" },
    { label: "Needs Retry", value: 0, color: "text-foreground" },
  ]);
  const [search, setSearch] = useState("");
  const [tableFilter, setTableFilter] = useState<FilterKey>("All");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [outcomeFilter, setOutcomeFilter] = useState("all");

  const fetchSummary = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        summary: "true",
        filter_type: dateFilter,
        filter: tableFilter,
        search: search
      });
      if (startDate && endDate) {
        params.set("start_date", startDate);
        params.set("end_date", endDate);
      }
      if (selectedAgentId !== "all") {
        params.set("agent_id", selectedAgentId);
      }
      if (sortOrder) {
        params.set("sort_order", sortOrder);
      }
      if (outcomeFilter && outcomeFilter !== "all") {
        params.set("outcome", outcomeFilter);
      }
      const res = await fetch(`/api/call-history?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSummary([
          { label: "Total", value: data.total || 0, color: "text-foreground" },
          { label: "Queued", value: data.queued || 0, color: "text-foreground" },
          { label: "Completed", value: data.completed || 0, color: "text-foreground" },
          { label: "Needs Retry", value: data.needsRetry || 0, color: "text-foreground" },
        ]);
      }
    } catch (err) {
      console.error("Failed to fetch leads summary:", err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedAgentId, dateFilter, startDate, endDate, tableFilter, search, sortOrder, outcomeFilter]);

  useEffect(() => {
    async function loadAgentIds() {
      try {
        const res = await fetch("/api/account/agents", { cache: "no-store" });
        const payload = await res.json();
        if (!res.ok) throw new Error(payload.error || "Failed to load account agents");
        setAgents(Array.isArray(payload.agents) ? payload.agents : []);
      } catch (err) {
        console.error("Failed to fetch account agent IDs:", err);
        setAgents([]);
      }
    }
    loadAgentIds();
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary, search, tableFilter]);

  return (
    <div className="max-w-[1400px] mx-auto w-full space-y-5">
      <h2 className="text-xl font-semibold tracking-tight">Overview</h2>

      {/* ── All Filters (Unified) ── */}
      <Card className="border-border/50 bg-card/60 backdrop-blur-sm p-4 animate-fade-in-up stagger-1">
        <CallHistoryFilterBar
          search={search}
          filter={tableFilter}
          selectedAgentId={selectedAgentId}
          agentOptions={agents}
          dateFilter={dateFilter}
          startDate={startDate}
          endDate={endDate}
          onSearchChange={setSearch}
          onFilterChange={setTableFilter}
          onAgentChange={setSelectedAgentId}
          onDateChange={({ filterType, startDate: from, endDate: to }) => {
            setDateFilter(filterType);
            setStartDate(from);
            setEndDate(to);
          }}
          sortOrder={sortOrder}
          onSortOrderChange={setSortOrder}
          outcomeFilter={outcomeFilter}
          onOutcomeFilterChange={setOutcomeFilter}
        />
      </Card>

      {/* ── Top Stats Bar ── */}
      {isLoading ? (
        <StatsCardsSkeleton />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {summary.map((s, i) => (
            <Card key={s.label} className={`border-border/50 bg-card/60 animate-fade-in-up stagger-${i + 1}`}>
              <CardHeader className="pb-0 pt-4 px-4">
                <CardTitle className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  {s.label}
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-4 px-4 pt-1">
                <p className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── Table Card ── */}
      <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-5">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-semibold">Call History</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <CallHistoryTable
            search={search}
            filter={tableFilter}
            selectedAgentId={selectedAgentId}
            dateFilter={dateFilter}
            startDate={startDate}
            endDate={endDate}
            agentOptions={agents}
            onAgentChange={setSelectedAgentId}
            sortOrder={sortOrder}
            outcomeFilter={outcomeFilter}
          />
        </CardContent>
      </Card>
    </div>
  );
}
