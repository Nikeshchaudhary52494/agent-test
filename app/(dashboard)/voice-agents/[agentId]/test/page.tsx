"use client";

import { use, useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useBalance } from "@/hooks/useBalance";
import {
  ChevronRight,
  PhoneCall,
} from "lucide-react";
import TelephonyView from "@/components/voice-agents/simulator/telephony-view";

export default function TestAgentPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const resolvedParams = use(params);
  const agentId = resolvedParams.agentId;
  const [agentData, setAgentData] = useState<any>(null);
  const balanceStatus = useBalance();
  const noBalance = !balanceStatus.isLoading && !balanceStatus.hasBalance;

  useEffect(() => {
    fetch(`/api/voice-agents/${agentId}`)
      .then(res => res.json())
      .then(data => setAgentData(data))
      .catch(err => console.error("Error fetching agent data:", err));
  }, [agentId]);

  const displayName = agentData?.name || `#${agentId}`;

  return (
    <div className="w-full space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
        <Link
          href="/voice-agents"
          className="hover:text-foreground transition-colors"
        >
          Voice Agents
        </Link>
        <ChevronRight className="w-4 h-4" />
        <Link
          href={`/voice-agents/${agentId}`}
          className="hover:text-foreground transition-colors"
        >
          {displayName}
        </Link>
        <ChevronRight className="w-4 h-4" />
        <span className="font-medium text-foreground">Simulator</span>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/10 pb-6 mb-2">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">
            {displayName}
          </h1>
          <p className="text-xs text-muted-foreground">
            Test your agent via outbound phone call.
          </p>
        </div>
        <Button variant="outline" size="sm" className="h-9 text-xs" asChild>
          <Link href={`/voice-agents/${agentId}`}>
            <ChevronRight className="w-3 h-3 mr-1 rotate-180" /> Back to Config
          </Link>
        </Button>
      </div>

      <div className="w-full">
        <TelephonyView 
          agentId={agentId} 
          noBalance={noBalance}
          reason={balanceStatus.reason}
        />
      </div>
    </div>
  );
}
