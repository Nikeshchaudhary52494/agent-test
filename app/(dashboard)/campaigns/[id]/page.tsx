"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { LayoutList, ActivitySquare, BarChart3, Play, RefreshCw, Wallet, Users } from "lucide-react";
import { useCampaignDetails, Tab } from "@/hooks/useCampaignDetails";
import { useBalance } from "@/hooks/useBalance";
import { CallHistoryTable } from "@/components/call-history/call-history-table";
import { CallHistoryFilterBar } from "@/components/call-history/call-history-filter-bar";
import type { FilterKey } from "@/lib/types";
import type { DateFilterType } from "@/lib/date-filter";
import { Card } from "@/components/ui/card";

import { CampaignHeader } from "@/components/campaigns/CampaignHeader";
import { CampaignInfoCard } from "@/components/campaigns/CampaignInfoCard";
import { CampaignWebhookDialog } from "@/components/campaigns/CampaignWebhookDialog";
import { CampaignStats } from "@/components/campaigns/CampaignStats";
import { CampaignActivityLogs } from "@/components/campaigns/CampaignActivityLogs";
import { CampaignSettingsDialogs } from "@/components/campaigns/CampaignSettingsDialogs";
import { CampaignAddLeadsDialog } from "@/components/campaigns/CampaignAddLeadsDialog";
import { Button } from "@/components/ui/button";

const STATUS_META: Record<string, { label: string; className: string }> = {
  queued: { label: "Queued", className: "text-muted-foreground" },
  calling: {
    label: "Calling",
    className: "text-blue-400 border-blue-400/30 bg-blue-400/10",
  },
  completed: {
    label: "Completed",
    className: "text-emerald-500 border-emerald-500/30 bg-emerald-500/10",
  },
  failed: {
    label: "Failed",
    className: "text-red-400 border-red-400/30 bg-red-400/10",
  },
  running: {
    label: "Running",
    className: "text-blue-400 border-blue-400/30 bg-blue-400/10",
  },
  paused: {
    label: "Paused",
    className: "text-amber-400 border-amber-400/30 bg-amber-400/10",
  },
};

export default function CampaignDetailsPage() {
  const params = useParams();
  const campaignId = params.id as string;

  const {
    campaign,
    leads,
    logs,
    isLoading,
    isLoadingLogs,
    isLaunching,
    activeTab,
    setActiveTab,
    handleControl,
    handleLaunch,
    updateCampaign,
    fetchLeads,
    fetchCampaign,
  } = useCampaignDetails(campaignId);

  // Balance guard — get workspace_id from campaign once loaded
  const balanceStatus = useBalance();
  const noBalance = !balanceStatus.isLoading && !balanceStatus.hasBalance;

  const [isWebhookModalOpen, setIsWebhookModalOpen] = useState(false);
  const [activeDialog, setActiveDialog] = useState<
    "retry" | "reschedule" | "time" | "concurrency" | null
  >(null);
  const [isAddLeadsOpen, setIsAddLeadsOpen] = useState(false);

  // Call History States
  const [callSearch, setCallSearch] = useState("");
  const [callFilter, setCallFilter] = useState<FilterKey>("All");
  const [dateFilter, setDateFilter] = useState<DateFilterType>("ALL_TIME");
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [outcomeFilter, setOutcomeFilter] = useState("all");

  if (isLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto space-y-6 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="h-10 w-1/3 bg-muted rounded-xl" />
          <div className="flex gap-2">
            <div className="h-10 w-24 bg-muted rounded-xl" />
            <div className="h-10 w-24 bg-muted rounded-xl" />
          </div>
        </div>
        <div className="h-48 bg-muted rounded-2xl" />
        <div className="grid grid-cols-4 gap-4">
          <div className="h-32 bg-muted rounded-2xl" />
          <div className="h-32 bg-muted rounded-2xl" />
          <div className="h-32 bg-muted rounded-2xl" />
          <div className="h-32 bg-muted rounded-2xl" />
        </div>
        <div className="h-96 bg-muted rounded-2xl" />
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        Campaign not found
      </div>
    );
  }

  const total = campaign.total_leads || 0;
  const completed = campaign.completed_leads || 0;
  const failed = campaign.failed_leads || 0;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="space-y-5 max-w-[1400px]">
      <CampaignHeader
        campaign={campaign}
        onOpenWebhook={() => setIsWebhookModalOpen(true)}
        onOpenDialog={setActiveDialog}
        onComplete={() => handleControl("complete")}
        onAddLeads={() => setIsAddLeadsOpen(true)}
      />

      <CampaignInfoCard
        campaign={campaign}
        onEditConcurrency={() => setActiveDialog("concurrency")}
      />

      {/* Tabs Navigation */}
      <div className="flex items-center border-b border-border/50">
        {[
          { id: "overview", label: "Overview", icon: LayoutList },
          { id: "analytics", label: "Analytics", icon: BarChart3 },
          { id: "leads", label: "Call Lines", icon: ActivitySquare },
          { id: "logs", label: "Logs", icon: ActivitySquare },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as Tab)}
            className={`flex items-center gap-2 px-6 py-3 text-sm font-medium transition-all relative ${
              activeTab === tab.id
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-8">
        {activeTab === "overview" && (
          <div className="space-y-10">
            {campaign.status === "draft" && (
              <div className="p-6 rounded-2xl bg-primary/5 border border-primary/10 flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    Campaign is ready to launch
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    All leads are queued and configuration is valid.
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  {noBalance && (
                    <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-1.5">
                      <Wallet className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {balanceStatus.reason ?? "Insufficient balance"}
                      </span>
                    </div>
                  )}
                  <Button
                    size="lg"
                    className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 rounded-xl shadow-lg shadow-primary/20"
                    onClick={handleLaunch}
                    disabled={isLaunching || noBalance}
                    title={
                      noBalance
                        ? (balanceStatus.reason ?? "Insufficient balance")
                        : undefined
                    }
                  >
                    {isLaunching ? (
                      <RefreshCw className="h-5 w-5 animate-spin" />
                    ) : (
                      <Play className="h-5 w-5" />
                    )}
                    Launch Now
                  </Button>
                </div>
              </div>
            )}

            <CampaignStats
              total={total}
              completed={completed}
              failed={failed}
              completionRate={completionRate}
              campaign={campaign}
            />
          </div>
        )}

        {activeTab === "analytics" && (
          <div className="flex flex-col items-center justify-center py-24 rounded-3xl border border-dashed border-border/50 bg-card/20">
            <div className="p-4 rounded-full bg-primary/5 mb-4">
              <BarChart3 className="h-8 w-8 text-primary/50" />
            </div>
            <h3 className="text-xl font-bold text-foreground">
              Analytics Coming Soon
            </h3>
            <p className="text-sm text-muted-foreground max-w-xs text-center mt-2">
              We are currently aggregating historical data for this campaign.
              Full analytical reports will be available shortly.
            </p>
          </div>
        )}

        {activeTab === "leads" && (
          <div className="space-y-4">
            <Card className="border-border/50 bg-card/60 backdrop-blur-sm p-4">
              <CallHistoryFilterBar
                search={callSearch}
                filter={callFilter}
                selectedAgentId="all"
                agentOptions={[]}
                hideAgentFilter={true}
                dateFilter={dateFilter}
                startDate={startDate}
                endDate={endDate}
                onSearchChange={setCallSearch}
                onFilterChange={setCallFilter}
                onAgentChange={() => {}}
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

            <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
              <div className="p-6 border-b border-border/50 flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <h3 className="text-base font-semibold">Call History</h3>
              </div>
              <div className="p-6">
                <CallHistoryTable
                  campaignId={campaignId}
                  search={callSearch}
                  filter={callFilter}
                  dateFilter={dateFilter}
                  startDate={startDate}
                  endDate={endDate}
                  selectedAgentId="all"
                  agentOptions={[]}
                  onAgentChange={() => {}}
                  compact={true}
                  mode="live"
                  sortOrder={sortOrder}
                  outcomeFilter={outcomeFilter}
                />
              </div>
            </Card>
          </div>
        )}

        {activeTab === "logs" && (
          <CampaignActivityLogs logs={logs} isLoading={isLoadingLogs} />
        )}
      </div>

      {activeDialog && (
        <CampaignSettingsDialogs
          campaign={campaign}
          isOpen={!!activeDialog}
          onClose={() => setActiveDialog(null)}
          type={activeDialog}
          onUpdate={updateCampaign}
        />
      )}

      <CampaignWebhookDialog
        isOpen={isWebhookModalOpen}
        onOpenChange={setIsWebhookModalOpen}
        campaign={campaign}
      />

      <CampaignAddLeadsDialog
        campaignId={campaignId}
        scriptVariables={campaign?.script_variables ?? []}
        isOpen={isAddLeadsOpen}
        onOpenChange={setIsAddLeadsOpen}
        onSuccess={() => {
          fetchLeads();
          fetchCampaign(true);
        }}
      />
    </div>
  );
}
