import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AgentHeaderProps {
  agentId: string;
  agentName?: string;
  isTesting: boolean;
  isDeploying: boolean;
  onTest: () => void;
  onDeploy: () => void;
}

export default function AgentHeader({
  agentId,
  agentName,
  isTesting,
  isDeploying,
  onTest,
  onDeploy,
}: AgentHeaderProps) {
  const displayName = agentName || `#${agentId}`;

  return (
    <>
      {/* BREADCRUMB */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
        <Link href="/voice-agents" className="hover:text-foreground transition-colors">
          Voice Agents
        </Link>
        <ChevronRight className="w-4 h-4" />
        <span className="font-medium text-foreground">{displayName}</span>
      </div>

      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/10 pb-6 mb-2">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">{displayName}</h1>
          <p className="text-xs text-muted-foreground">
            Configure the capabilities and analyze historical metrics.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="h-9 text-xs border-amber-500/20 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 dark:text-amber-400"
            onClick={onTest}
            disabled={isTesting}
          >
            {isTesting ? "Starting..." : "Test Agent"}
          </Button>
          <Button
            className="h-9 text-xs bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black shadow-sm"
            onClick={onDeploy}
            disabled={isDeploying}
          >
            {isDeploying ? "Deploying..." : "Deploy"}
          </Button>
        </div>
      </div>
    </>
  );
}
