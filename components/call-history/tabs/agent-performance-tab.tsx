import { Gauge, Target, Handshake, Brain, ArrowRight, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface AgentPerformanceTabProps {
  data?: Record<string, any>;
  agentId?: string;
  hasAgentPerformance?: boolean;
  activityId?: string;
  transcript?: string;
}

export function AgentPerformanceTab({ 
  data: initialData = {}, 
  agentId, 
  hasAgentPerformance = true,
  activityId,
  transcript
}: AgentPerformanceTabProps) {
  const [data, setData] = useState(initialData);
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onExtract = async () => {
    if (!activityId || !transcript) return;
    setIsExtracting(true);
    setError(null);
    try {
      const res = await fetch("/api/call-history/extract-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activity_id: activityId, transcript }),
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Extraction failed");
      }
      const result = await res.json();
      if (result.advancedData) {
        setData(result.advancedData);
      }
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setIsExtracting(false);
    }
  };
  const performanceMetrics = [
    // ... (same as before)
    {
      key: "agent_tone",
      label: "Agent Tone",
      icon: Gauge,
      color: "text-[#1DAFC6]",
      bg: "bg-[#1DAFC6]/10",
      progressColor: "bg-[#1DAFC6]",
    },
    {
      key: "script_adherence",
      label: "Script Adherence",
      icon: Target,
      color: "text-[#58C4D5]",
      bg: "bg-[#58C4D5]/10",
      progressColor: "bg-[#58C4D5]",
    },
    {
      key: "cross_sell",
      label: "Cross Sell",
      icon: Handshake,
      color: "text-[#137382]",
      bg: "bg-[#137382]/10",
      progressColor: "bg-[#137382]",
    },
    {
      key: "faq_accuracy",
      label: "FAQ Accuracy",
      icon: Brain,
      color: "text-[#93D9E4]",
      bg: "bg-[#93D9E4]/10",
      progressColor: "bg-[#93D9E4]",
    },
  ];

  const parseValue = (val: any) => {
    if (typeof val === "number") return val;
    if (typeof val === "string") {
      const num = parseInt(val, 10);
      if (!isNaN(num)) return num;
      const lowered = val.toLowerCase();
      if (lowered === "high" || lowered === "yes" || lowered === "excellent") return 9;
      if (lowered === "medium" || lowered === "good") return 6;
      if (lowered === "low" || lowered === "no" || lowered === "poor") return 2;
    }
    return 0;
  };

  const hasData = Object.keys(data || {}).length > 0;

  if (!hasAgentPerformance) {
    return (
      <div className="py-12 px-6 text-center border border-dashed border-border/40 rounded-[24px] bg-muted/5 space-y-4">
        <div className="space-y-2">
          <p className="text-[12px] text-muted-foreground uppercase tracking-widest font-bold">Agent Performance is OFF</p>
          <p className="text-sm text-muted-foreground/60 max-w-[240px] mx-auto">
            Enable performance metrics in agent settings to see tone, adherence, and accuracy analysis.
          </p>
        </div>
        <Link 
          href={`/voice-agents/${agentId}?tab=data-extraction`}
          className="inline-flex items-center gap-2 text-[#1DAFC6] text-xs font-bold hover:underline"
        >
          Turn on Performance Analysis <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    );
  }

  if (!hasData) {
    return (
      <div className="py-16 text-center border border-dashed border-border/40 rounded-[24px] bg-muted/5 space-y-4">
        <div>
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Analysis Pending</p>
          <p className="text-[11px] text-muted-foreground/50 mt-1">Metrics will appear once the call analysis is complete.</p>
        </div>
        {transcript && (
          <div className="pt-2">
            <Button size="sm" variant="secondary" onClick={onExtract} disabled={isExtracting}>
              {isExtracting ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Extracting...</>
              ) : (
                <><Sparkles className="mr-2 h-4 w-4 text-blue-500" /> Extract Performance Metrics</>
              )}
            </Button>
            {error && <p className="text-red-500 text-[10px] mt-2">{error}</p>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3">
        {performanceMetrics.map((metric) => {
          const rawValue = data[metric.key];
          const score = parseValue(rawValue);
          const percentage = (score / 10) * 100;

          return (
            <div key={metric.key} className="p-4 rounded-xl border border-border/40 bg-card/30 space-y-3.5 transition-colors hover:border-[#1DAFC6]/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={`p-1.5 rounded-md ${metric.bg}`}>
                    <metric.icon className={`h-3.5 w-3.5 ${metric.color}`} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
                    {metric.label}
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-sm font-bold tracking-tight">{score}</span>
                  <span className="text-[10px] text-muted-foreground font-medium">/ 10</span>
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="h-1 w-full bg-muted/20 rounded-full overflow-hidden">
                  <div 
                    className={`h-full ${metric.progressColor} transition-all duration-1000 ease-out`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <div className="flex justify-between text-[8px] text-muted-foreground/50 uppercase tracking-[0.2em] font-bold px-0.5">
                  <span>Critical</span>
                  <span>Target</span>
                  <span>Optimal</span>
                </div>
              </div>

              <div className="flex gap-2 items-center pt-0.5">
                <div className="h-1 w-1 rounded-full bg-[#1DAFC6]/40" />
                <p className="text-[10px] text-muted-foreground/80 font-medium italic">
                  {typeof rawValue === "string" ? rawValue : "Automated metric analysis"}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
