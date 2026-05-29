"use client";

import React from "react";
import { Search, RefreshCw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface CampaignsFiltersProps {
  search: string;
  setSearch: (s: string) => void;
  statusFilter: string;
  setStatusFilter: (s: string) => void;
  botFilter: string;
  setBotFilter: (s: string) => void;
  uniqueBots: { id: any; name: string }[];
  onRefresh: () => void;
}

export function CampaignsFilters({
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  botFilter,
  setBotFilter,
  uniqueBots,
  onRefresh,
}: CampaignsFiltersProps) {
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <div className="relative flex-1 min-w-[200px] max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 bg-card/60"
        />
      </div>
      <select
        className="flex h-9 rounded-md border border-input bg-card/60 px-3 py-1 text-sm ring-offset-background min-w-[130px]"
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
      >
        <option value="">All Statuses</option>
        <option value="draft">Draft</option>
        <option value="running">Running</option>
        <option value="completed">Completed</option>
        <option value="failed">Failed</option>
        <option value="paused">Paused</option>
      </select>
      <select
        className="flex h-9 rounded-md border border-input bg-card/60 px-3 py-1 text-sm ring-offset-background min-w-[130px]"
        value={botFilter}
        onChange={(e) => setBotFilter(e.target.value)}
      >
        <option value="">All Bots</option>
        {uniqueBots.map((b) => (
          <option key={b.id} value={String(b.id)}>
            {b.name}
          </option>
        ))}
      </select>
      <Button variant="ghost" size="icon" onClick={onRefresh} className="ml-auto">
        <RefreshCw className="h-4 w-4" />
      </Button>
    </div>
  );
}
