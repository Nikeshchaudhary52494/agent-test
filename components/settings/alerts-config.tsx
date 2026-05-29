"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  ArrowRight,
  Settings2,
} from "lucide-react";
import type { Integration } from "@/lib/types";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import { SlackConfigDialog } from "@/components/integrations/slack-config-dialog";
import { EmailConfigDialog } from "@/components/integrations/email-config-dialog";

export function AlertsConfig({ 
  integrations,
  onRefresh 
}: { 
  integrations: (Integration & { configured?: boolean; config?: any })[];
  onRefresh: () => Promise<void>;
}) {
  const [isAuthorizing, setIsAuthorizing] = useState<string | null>(null);
  const [isDisconnecting, setIsDisconnecting] = useState<string | null>(null);
  const [slackConfigOpen, setSlackConfigOpen] = useState(false);
  const [emailConfigOpen, setEmailConfigOpen] = useState(false);
  const [selectedIntegration, setSelectedIntegration] = useState<any>(null);
  
  const router = useRouter();
  const searchParams = useSearchParams();

  // Filter for alerts only
  const alertIntegrations = integrations.filter(i => 
    ["slack", "email"].includes(i.name.toLowerCase())
  );

  // Handle successful redirect
  useEffect(() => {
    if (searchParams.get("success") === "true") {
      const provider = searchParams.get("provider");
      if (["slack", "email"].includes(provider?.toLowerCase() || "")) {
        toast.success(`${provider} connected successfully!`);
        // Clear query params
        router.replace("/settings");
      }
    }
  }, [searchParams, router]);

  async function connect(integration: Integration) {
    if (integration.name.toLowerCase() === "email") {
      setSelectedIntegration(integration);
      setEmailConfigOpen(true);
      return;
    }

    setIsAuthorizing(integration.id);
    try {
      const res = await fetch(`/api/integrations/composio/authorize?provider=${integration.name.toLowerCase()}`);
      const data = await res.json();
      
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || "Failed to get authorization URL");
      }
    } catch (err: any) {
      toast.error("Failed to initiate connection", {
        description: err.message
      });
      setIsAuthorizing(null);
    }
  }

  async function disconnect(integration: Integration) {
    if (isDisconnecting === integration.id) return;
    
    setIsDisconnecting(integration.id);
    try {
      const res = await fetch(`/api/integrations/composio/disconnect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: integration.name.toLowerCase() })
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || "Failed to disconnect");
      }
      
      toast.success(`${integration.name} disconnected successfully`);
      await onRefresh();
    } catch (err: any) {
      toast.error("Failed to disconnect", {
        description: err.message
      });
    } finally {
      setIsDisconnecting(null);
    }
  }

  function handleConfigure(integration: Integration) {
    setSelectedIntegration(integration);
    if (integration.name.toLowerCase() === "slack") {
      setSlackConfigOpen(true);
    } else if (integration.name.toLowerCase() === "email") {
      setEmailConfigOpen(true);
    }
  }

  const slackIntegration = integrations.find(i => i.name.toLowerCase() === "slack");

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {alertIntegrations.map((integration, i) => {
          const isConnected = integration.connected;
          const isConfigured = integration.configured;

          return (
            <Card
              key={integration.id}
              className={cn(
                "group border-border/50 bg-card/60 backdrop-blur-sm transition-all duration-300 animate-fade-in-up",
                `stagger-${Math.min(i + 1, 6)}`,
                isConnected
                  ? "hover:border-emerald-400/30 hover:shadow-[0_0_24px_2px_theme(colors.emerald.400/8%)]"
                  : "hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
              )}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  {/* Logo */}
                  <div className="shrink-0 transition-transform duration-200 group-hover:scale-110 flex items-center justify-center h-11">
                    <Image
                      src={`/images/${integration.name.toLowerCase().replace(/ /g, "-")}.png`}
                      alt={`${integration.name} logo`}
                      width={40}
                      height={40}
                      className="h-10 w-10 object-contain"
                      onError={(e) => { (e.target as HTMLImageElement).src = "/images/agent.png"; }}
                    />
                  </div>

                  {/* Status badge */}
                  {isConnected ? (
                    <Badge
                      variant="outline"
                      className={cn(
                        "gap-1 text-[11px] shrink-0",
                        isConfigured 
                          ? "border-emerald-400/30 text-emerald-400 bg-emerald-400/10"
                          : "border-amber-400/30 text-amber-400 bg-amber-400/10"
                      )}
                    >
                      {isConfigured ? <CheckCircle2 className="h-3 w-3" /> : <Settings2 className="h-3 w-3 animate-pulse" />}
                      {isConfigured ? "Active" : "Pending Config"}
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-border/50 text-muted-foreground text-[11px] shrink-0"
                    >
                      Not Connected
                    </Badge>
                  )}
                </div>

                <div className="mt-1">
                  <h3 className="font-semibold text-sm">{integration.name}</h3>
                  <Badge
                    variant="outline"
                    className={cn(
                      "mt-1 text-[10px] px-1.5 py-0",
                      "border-border/50 text-muted-foreground"
                    )}
                  >
                    {integration.category}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {integration.description}
                </p>

                <div className="flex gap-2">
                  {!isConnected ? (
                    <Button
                      size="sm"
                      className="w-full gap-2 bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black shadow-sm"
                      onClick={() => connect(integration)}
                      disabled={isAuthorizing === integration.id}
                    >
                      {isAuthorizing === integration.id ? (
                        <>Connecting...</>
                      ) : (
                        <>
                          Connect
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </Button>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 gap-2 border-emerald-400/30 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/10 dark:text-emerald-400"
                        onClick={() => handleConfigure(integration)}
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        Configure
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="px-2 text-muted-foreground hover:text-destructive"
                        onClick={() => disconnect(integration)}
                        disabled={isDisconnecting === integration.id}
                      >
                        {isDisconnecting === integration.id ? "Disconnecting..." : "Disconnect"}
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <SlackConfigDialog 
        open={slackConfigOpen} 
        onOpenChange={setSlackConfigOpen}
        initialConfig={slackIntegration?.config}
        onSave={onRefresh}
      />

      <EmailConfigDialog
        open={emailConfigOpen}
        onOpenChange={setEmailConfigOpen}
        provider="email"
        initialConfig={selectedIntegration?.config}
        defaultEmail={selectedIntegration?.config?.email}
        onSave={onRefresh}
      />
    </>
  );
}
