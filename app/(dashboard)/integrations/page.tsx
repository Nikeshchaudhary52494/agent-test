"use client";
import { useEffect, useState } from "react";
import { IntegrationCards } from "@/components/integrations/integration-cards";
import { Plug, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSimulatedLoad } from "@/hooks/use-simulated-load";
import { CardGridSkeleton } from "@/components/shared/loading-skeletons";
import { INTEGRATIONS } from "@/lib/constants";
import { toast } from "sonner";

export default function IntegrationsPage() {
  const [integrations, setIntegrations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    available: INTEGRATIONS.length,
    connected: 0,
    pending: 0,
  });

  const fetchStatus = async () => {
    try {
      const res = await fetch("/api/integrations/status");
      const data = await res.json();
      if (data.integrations) {
        // Filter out Slack and Email as they are moved to Settings > Alerts
        const filtered = data.integrations.filter((i: any) => 
          !["slack", "email"].includes(i.name.toLowerCase())
        );
        setIntegrations(filtered);

        // Calculate stats
        const available = filtered.length;
        const connected = filtered.filter((i: any) => i.connected).length;
        const pending = filtered.filter((i: any) => i.connected && !i.configured).length;

        setStats({ available, connected, pending });
      }
    } catch (err) {
      toast.error("Failed to load integrations status");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const summaryData = [
    {
      label: "Available",
      value: stats.available.toString(),
      color: "text-foreground",
    },
    {
      label: "Connected",
      value: stats.connected.toString(),
      color: "text-emerald-400",
    },
    {
      label: "Pending",
      value: stats.pending.toString(),
      color: "text-amber-400",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header section */}
      <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-1">
        <CardHeader className="pb-3 flex flex-row items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-primary">
            <Plug className="h-4 w-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground leading-none">
              Connect your favourite tools to supercharge your voice agents.
            </p>
          </div>
          <div className="ml-auto flex items-center gap-4 hidden sm:flex">
            {summaryData.map((s) => (
              <div key={s.label} className="text-center">
                <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-[11px] text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
        </CardHeader>
        {/* Mobile summary */}
        <CardContent className="sm:hidden pt-0">
          <div className="grid grid-cols-3 gap-2">
            {summaryData.map((s) => (
              <div
                key={s.label}
                className="rounded-lg bg-muted/40 py-2 text-center"
              >
                <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                <p className="text-[10px] text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Connected integrations callout */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground animate-fade-in stagger-2">
        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
        <span>
          <span className="font-medium text-emerald-400">
            {stats.connected} integrations connected
          </span>{" "}
          — click any card to toggle the connection status.
        </span>
      </div>

      {/* Cards */}
      {isLoading ? (
        <CardGridSkeleton count={6} />
      ) : (
        <IntegrationCards integrations={integrations} onRefresh={fetchStatus} />
      )}
    </div>
  );
}
