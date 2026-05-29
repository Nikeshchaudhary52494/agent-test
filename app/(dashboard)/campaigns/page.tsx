"use client";

import { useState, useEffect, useCallback } from "react";
import { CampaignListTable } from "@/components/campaigns/CampaignListTable";
import { CampaignsHeader } from "@/components/campaigns/CampaignsHeader";
import { CampaignsFilters } from "@/components/campaigns/CampaignsFilters";

const STATUS_META: Record<string, { label: string; className: string }> = {
  draft: {
    label: "Draft",
    className: "bg-muted/60 text-muted-foreground border-border",
  },
  running: {
    label: "Running",
    className: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  completed: {
    label: "Completed",
    className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  failed: {
    label: "Failed",
    className: "bg-red-500/10 text-red-400 border-red-500/20",
  },
  paused: {
    label: "Paused",
    className: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  },
};

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [botFilter, setBotFilter] = useState("");

  const fetchCampaigns = useCallback(async () => {
    try {
      const res = await fetch("/api/campaigns");
      if (!res.ok) return;
      const data = await res.json();
      setCampaigns(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error loading campaigns:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCampaigns();
    const interval = setInterval(fetchCampaigns, 5000);
    return () => clearInterval(interval);
  }, [fetchCampaigns]);

  const filtered = campaigns.filter((c) => {
    const matchSearch =
      !search ||
      c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.omnidim_agent_name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !statusFilter || c.status === statusFilter;
    const matchBot = !botFilter || String(c.omnidim_agent_id) === botFilter;
    return matchSearch && matchStatus && matchBot;
  });

  const uniqueBots = Array.from(
    new Set(campaigns.map((c) => c.omnidim_agent_id))
  ).map((id) => ({
    id,
    name:
      campaigns.find((c) => c.omnidim_agent_id === id)?.omnidim_agent_name ||
      `Bot ${id}`,
  }));

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/campaigns/${id}`, { method: "DELETE" });
      if (res.ok) fetchCampaigns();
    } catch (err) {
      console.error("Failed to delete campaign:", err);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto w-full space-y-5">
      <CampaignsHeader />

      <CampaignsFilters
        search={search}
        setSearch={setSearch}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        botFilter={botFilter}
        setBotFilter={setBotFilter}
        uniqueBots={uniqueBots}
        onRefresh={fetchCampaigns}
      />

      <CampaignListTable
        campaigns={filtered}
        isLoading={isLoading}
        statusMeta={STATUS_META}
        onDelete={handleDelete}
      />

      {!isLoading && filtered.length > 0 && (
        <div className="px-4 py-2 text-xs text-muted-foreground">
          Showing {filtered.length} of {campaigns.length} campaigns
        </div>
      )}
    </div>
  );
}
