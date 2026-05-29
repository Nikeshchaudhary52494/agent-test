"use client";

import React, { useState, useEffect } from "react";
import { DashboardSkeleton } from "@/components/shared/loading-skeletons";
import type { DateFilterType } from "@/lib/date-filter";
import type { BalanceAnalyticsSummary } from "@/lib/types";

// Modular Components
import { AnalyticsHeader } from "@/components/analytics/AnalyticsHeader";
import { StatCards } from "@/components/analytics/StatCards";
import { IntentDistributionChart } from "@/components/analytics/IntentDistributionChart";
import { EngagementChart } from "@/components/analytics/EngagementChart";
import { PerformanceTrendsChart } from "@/components/analytics/PerformanceTrendsChart";

interface DashboardData {
  summary: { totalCalls: number; retries: number; pickedUp: number; rnr: number };
  intent: { name: string; value: number }[];
  engagement: { day: string; calls: number }[];
  performance: { name: string; sentiments: number; objectiveHandling: number; scriptDeviation: number }[];
}

export default function AnalyticsPage() {
  const [viewType, setViewType] = useState<string>("live"); // 'test' = agents, 'live' = campaigns
  const [entities, setEntities] = useState<{ agents: any[]; campaigns: any[] }>({
    agents: [],
    campaigns: [],
  });
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFetchingBalance, setIsFetchingBalance] = useState(false);

  // Date Range state
  const [dateFilter, setDateFilter] = useState<{
    filterType: DateFilterType;
    startDate: string | null;
    endDate: string | null;
  }>({
    filterType: "PAST_7_DAYS",
    startDate: null,
    endDate: null,
  });

  // Balance metrics
  const [balanceSummary, setBalanceSummary] = useState<BalanceAnalyticsSummary | null>(null);

  // Initial Data Fetch
  useEffect(() => {
    async function init() {
      try {
        setLoading(true);

        // 1. Fetch Agents and Campaigns
        const [agentRes, campaignRes] = await Promise.all([
          fetch("/api/account/agents"),
          fetch("/api/campaigns")
        ]);

        const agentPayload = await agentRes.json();
        const campaigns = await campaignRes.json();
        
        const agents = Array.isArray(agentPayload.agents) ? agentPayload.agents : [];
        const validCampaigns = Array.isArray(campaigns) ? campaigns : [];
        
        setEntities({ agents, campaigns: validCampaigns });
        
        // Default selection based on current viewType
        const defaultItems = viewType === "test" ? agents : validCampaigns;
        if (selectedItems.length === 0) {
          setSelectedItems(defaultItems.map((a: any) => a.id));
        }

        // 2. Fetch Analytics Data
        const params = new URLSearchParams({
          filter_type: dateFilter.filterType,
          mode: viewType === "test" ? "test" : "live", // Sync mode with viewType
          ...(dateFilter.startDate && { start_date: dateFilter.startDate }),
          ...(dateFilter.endDate && { end_date: dateFilter.endDate }),
          ...(viewType === "test"
            ? { agent_ids: agents.map((a: any) => a.id).join(",") }
            : {}), // Don't filter by campaigns initially if all are selected
        });

        const res = await fetch(`/api/analytics?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to fetch analytics");

        const data = await res.json();
        
        // Map real summary data
        setDashboardData({
          summary: {
            totalCalls: data.summary.calls_made,
            retries: data.summary.needs_retry,
            pickedUp: data.summary.completed_calls,
            rnr: data.summary.failed_calls
          },
          intent: data.intents || [],
          engagement: data.daily.map((d: any) => ({
            day: d.day,
            calls: d.total_calls,
          })),
          performance: data.performance || []
        });

      } catch (err) {
        console.error("Dashboard init failed:", err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  // Fetch balance
  useEffect(() => {
    async function fetchBalance() {
      setIsFetchingBalance(true);
      try {
        const res = await fetch(`/api/balance/summary`);
        if (res.ok) {
          const { data } = await res.json();
          setBalanceSummary(data);
        }
      } catch (err) {
        console.error("Failed to fetch balance:", err);
      } finally {
        setIsFetchingBalance(false);
      }
    }
    fetchBalance();
  }, []);

  // Handle tab switching: Auto-select all entities for the new tab
  useEffect(() => {
    if (!loading && (entities.agents.length > 0 || entities.campaigns.length > 0)) {
      const defaultItems = viewType === "test" ? entities.agents : entities.campaigns;
      setSelectedItems(defaultItems.map((item: any) => item.id));
    }
  }, [viewType, entities.agents.length, entities.campaigns.length, loading]);

  // Subsequent Refetch on Filter Change
  useEffect(() => {
    if (loading) return;

    async function refetch() {
      try {
        const params = new URLSearchParams({
          filter_type: dateFilter.filterType,
          mode: viewType === "test" ? "test" : "live",
          ...(dateFilter.startDate && { start_date: dateFilter.startDate }),
          ...(dateFilter.endDate && { end_date: dateFilter.endDate }),
          ...(viewType === "test"
            ? (selectedItems.length === entities.agents.length && entities.agents.length > 0
                ? { agent_id: "all" }
                : { agent_ids: selectedItems.join(",") })
            : (selectedItems.length === entities.campaigns.length && entities.campaigns.length > 0
                ? {} // Global live view
                : { campaign_ids: selectedItems.join(",") })),
        });

        const res = await fetch(`/api/analytics?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        
        setDashboardData({
          summary: {
            totalCalls: data.summary.calls_made,
            retries: data.summary.needs_retry,
            pickedUp: data.summary.completed_calls,
            rnr: data.summary.failed_calls
          },
          intent: data.intents || [],
          engagement: data.daily.map((d: any) => ({
            day: d.day,
            calls: d.total_calls,
          })),
          performance: data.performance || []
        });
      } catch (err) {
        console.error("Dashboard refetch failed:", err);
      }
    }
    refetch();
  }, [dateFilter, viewType, selectedItems]);

  const getComparisonLabel = () => {
    if (dateFilter.startDate && dateFilter.endDate) return "for selected range";
    switch (dateFilter.filterType) {
      case "PAST_7_DAYS":
        return "from last week";
      case "LAST_MONTH":
        return "from last month";
      case "LAST_3_MONTHS":
        return "from last quarter";
      case "ALL_TIME":
        return "total recorded";
      default:
        return "from last week";
    }
  };

  if (loading || !dashboardData) return <DashboardSkeleton />;

  return (
    <div className="max-w-[1400px] mx-auto w-full space-y-8">
      {/* Top Header & Filter Section */}
      <AnalyticsHeader
        dateFilter={dateFilter}
        setDateFilter={setDateFilter}
        viewType={viewType}
        setViewType={setViewType}
        entities={entities}
        selectedItems={selectedItems}
        setSelectedItems={setSelectedItems}
      />

      {/* Summary Stat Cards */}
      <StatCards
        dashboardData={dashboardData}
        balanceSummary={balanceSummary}
        isFetchingBalance={isFetchingBalance}
        getComparisonLabel={getComparisonLabel}
      />

      {/* Row 1: Pie and Line Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-6">
        <IntentDistributionChart data={dashboardData.intent} />
        <EngagementChart data={dashboardData.engagement} />
      </div>


      <div className="grid grid-cols-1 gap-6">
        <PerformanceTrendsChart data={dashboardData.performance} />
      </div>
    </div>
  );
}
