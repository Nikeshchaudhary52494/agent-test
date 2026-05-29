import Link from "next/link";
import { ChevronRight } from "lucide-react";

export default function SimulatorHeader({ agentId }: { agentId: string }) {
  return (
    <nav className="flex items-center gap-2 text-sm text-muted-foreground shrink-0">
      <Link href="/voice-agents" className="hover:text-primary transition-colors">
        Voice Agents
      </Link>
      <ChevronRight className="w-4 h-4" />
      <Link href={`/voice-agents/${agentId}`} className="hover:text-primary transition-colors">
        Agent #{agentId}
      </Link>
      <ChevronRight className="w-4 h-4" />
      <span className="font-medium text-foreground">Interactive Simulator</span>
    </nav>
  );
}
