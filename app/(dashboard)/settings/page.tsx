"use client"
import { useEffect, useState } from "react";
import { AlertsConfig } from "@/components/settings/alerts-config";
import { Settings, BellRing } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { CardGridSkeleton } from "@/components/shared/loading-skeletons";
import { toast } from "sonner";

export default function SettingsPage() {
  const [integrations, setIntegrations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchStatus = async () => {
    try {
      const res = await fetch("/api/integrations/status");
      const data = await res.json();
      if (data.integrations) {
        setIntegrations(data.integrations);
      }
    } catch (err) {
      toast.error("Failed to load settings");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header section */}
      <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-1">
        <CardHeader className="pb-3 flex flex-row items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-primary">
            <Settings className="h-4 w-4 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground leading-none">Settings</h1>
            <p className="text-xs text-muted-foreground mt-1">
              Manage your account preferences and alert notifications.
            </p>
          </div>
        </CardHeader>
      </Card>

      <section className="space-y-4">
        <div className="flex items-center gap-2 px-1">
          <BellRing className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground/80">
            Alert Notifications
          </h2>
        </div>
        
        {isLoading ? (
          <CardGridSkeleton count={2} />
        ) : (
          <AlertsConfig
            integrations={integrations}
            onRefresh={fetchStatus}
          />
        )}
      </section>
    </div>
  );
}
