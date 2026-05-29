import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";

export type Tab = "overview" | "analytics" | "leads" | "logs";

export function useCampaignDetails(campaignId: string) {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [campaign, setCampaign] = useState<any>(null);
  const [leads, setLeads] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [isControlling, setIsControlling] = useState(false);

  const fetchCampaign = useCallback(
    async (isSilent = false) => {
      try {
        if (!isSilent) setIsRefreshing(true);
        const res = await fetch(`/api/campaigns/${campaignId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.campaign) {
            setCampaign(data.campaign);
          }
        }
      } catch (err) {
        console.error("Failed to fetch campaign:", err);
      } finally {
        if (!isSilent) setIsRefreshing(false);
        setIsLoading(false);
      }
    },
    [campaignId]
  );

  const updateCampaign = async (fields: any) => {
    try {
      const res = await fetch(`/api/campaigns/${campaignId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (res.ok) {
        toast.success("Campaign updated successfully");
        fetchCampaign(true);
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to update campaign");
      }
    } catch (err) {
      console.error("Update error:", err);
      toast.error("An unexpected error occurred");
    }
  };

  const fetchLeads = useCallback(async () => {
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/call-history`);
      if (res.ok) {
        const data = await res.json();
        setLeads(data.leads || []);
      }
    } catch (err) {
      console.error("Failed to fetch leads:", err);
    }
  }, [campaignId]);

  const fetchLogs = useCallback(
    async (isSilent = false) => {
      try {
        if (!isSilent) setIsLoadingLogs(true);
        const res = await fetch(`/api/campaigns/${campaignId}/logs`);
        if (res.ok) {
          const data = await res.json();
          setLogs(data.logs || []);
        }
      } catch (err) {
        console.error("Failed to fetch logs:", err);
      } finally {
        if (!isSilent) setIsLoadingLogs(false);
      }
    },
    [campaignId]
  );

  const handleControl = async (action: "pause" | "resume" | "complete") => {
    try {
      setIsControlling(true);
      if (action === "complete") {
        await updateCampaign({ status: "completed" });
        return;
      }

      const res = await fetch(`/api/campaigns/${campaignId}/control`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok) {
        setCampaign((prev: any) =>
          prev ? { ...prev, status: data.status } : prev
        );
        toast.success(`Campaign ${action === "pause" ? "paused" : "resumed"}`);
      } else {
        toast.error(data.error || "Failed to control campaign");
      }
    } catch (err) {
      console.error("[campaign/control] error:", err);
    } finally {
      setIsControlling(false);
    }
  };

  const handleLaunch = async () => {
    try {
      setIsLaunching(true);
      const res = await fetch(`/api/campaigns/${campaignId}/execute`, {
        method: "POST",
      });
      if (res.ok) {
        toast.success("Campaign launched!");
        fetchCampaign();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to launch campaign");
      }
    } catch (err) {
      console.error("Failed to launch campaign:", err);
    } finally {
      setIsLaunching(false);
    }
  };

  // Initial load
  useEffect(() => {
    if (campaignId) {
      fetchCampaign();
      fetchLeads();
      fetchLogs();
    }
  }, [campaignId, fetchCampaign, fetchLeads, fetchLogs]);

  // Background polling (Silent)
  useEffect(() => {
    if (!campaignId || isLoading) return;

    const interval = setInterval(() => {
      fetchCampaign(true);
      fetchLeads();
      if (activeTab === "logs") {
        fetchLogs(true);
      }
    }, 8000);

    return () => clearInterval(interval);
  }, [campaignId, isLoading, activeTab, fetchCampaign, fetchLeads, fetchLogs]);

  return {
    campaign,
    leads,
    logs,
    isLoading,
    isRefreshing,
    isLoadingLogs,
    isLaunching,
    isControlling,
    activeTab,
    setActiveTab,
    handleControl,
    handleLaunch,
    updateCampaign,
    fetchLeads,
    fetchCampaign,
  };
}
