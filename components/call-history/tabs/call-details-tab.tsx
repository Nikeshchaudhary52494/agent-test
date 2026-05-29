"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, Sparkles } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertCircle, CheckCircle2, Clock, Coins, Download, FileText, ListChecks, PhoneOff } from "lucide-react";
import { toast } from "sonner";
import type { CallInsights, LeadJob } from "@/lib/types";
import { TranscriptChat } from "@/components/call-history/transcript-chat";
import { parseTranscriptWithInteractions } from "@/lib/transcript/parse-transcript";

interface CallDetailsTabProps {
  call: LeadJob["call"];
  activityId?: string;
  extractedFields?: Record<string, unknown>;
  advancedExtractedData?: Record<string, unknown>;
}

export function CallDetailsTab({ call, activityId, extractedFields, advancedExtractedData }: CallDetailsTabProps) {
  const [localInsights, setLocalInsights] = useState<CallInsights | undefined>(call.insights);
  const [localNextSteps, setLocalNextSteps] = useState<string[] | undefined>(call.next_steps);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorGenerating, setErrorGenerating] = useState<string | null>(null);
  const [isGeneratingNextSteps, setIsGeneratingNextSteps] = useState(false);
  const [errorNextSteps, setErrorNextSteps] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playbackRate, setPlaybackRate] = useState("1");
  const [audioDuration, setAudioDuration] = useState<string | null>(null);

  // Sync local state when the parent passes a different lead
  useEffect(() => { setLocalInsights(call.insights); }, [call.insights]);
  useEffect(() => { setLocalNextSteps(call.next_steps); }, [call.next_steps]);

  const parsedMessages = parseTranscriptWithInteractions(
    call.transcript,
    call.transcriptInteractions
  );

  const onSpeedChange = (value: string) => {
    const rate = Number(value);
    if (!audioRef.current || Number.isNaN(rate)) return;
    audioRef.current.playbackRate = rate;
    setPlaybackRate(value);
  };

  const onLoadedMetadata = () => {
    if (audioRef.current) {
      const dur = audioRef.current.duration;
      if (dur && !Number.isNaN(dur)) {
        // Use Math.ceil to match audio player display rounding
        const totalSeconds = Math.ceil(dur);
        const m = Math.floor(totalSeconds / 60);
        const s = totalSeconds % 60;
        setAudioDuration(`${m}m ${s}s`);
      }
    }
    onSpeedChange(playbackRate);
  };

  const onGenerateInsights = async () => {
    if (!activityId || !call.transcript) return;

    if (call.transcript.trim().length < 50) {
      toast.info("Transcription is too short to generate insights.");
      return;
    }

    setIsGenerating(true);
    setErrorGenerating(null);
    try {
      const res = await fetch("/api/call-history/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activity_id: activityId, transcript: call.transcript }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Generation failed");
      }
      const data = await res.json();
      if (data.insights) setLocalInsights(data.insights);
    } catch (err: any) {
      setErrorGenerating(err.message || "Something went wrong.");
    } finally {
      setIsGenerating(false);
    }
  };

  const onGenerateNextSteps = async () => {
    if (!activityId || !call.transcript) return;

    if (call.transcript.trim().length < 50) {
      toast.info("Transcription is too short to generate next steps.");
      return;
    }

    setIsGeneratingNextSteps(true);
    setErrorNextSteps(null);
    try {
      const res = await fetch("/api/call-history/next-steps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activity_id: activityId, transcript: call.transcript }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Generation failed");
      }
      const data = await res.json();
      if (data.next_steps) setLocalNextSteps(data.next_steps);
    } catch (err: any) {
      setErrorNextSteps(err.message || "Something went wrong.");
    } finally {
      setIsGeneratingNextSteps(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Duration", value: audioDuration || call.duration || "—", icon: Clock },
          { label: "Charged", value: call.balanceUsed ?? "—", icon: Coins },
          { label: "Outcome", value: call.outcome ? call.outcome.replace("_", " ") : "—", icon: CheckCircle2 },
          { label: "Timestamp", value: call.timestamp ?? "—", icon: FileText },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-border/50 bg-muted/20 p-3 space-y-1">
            <item.icon className="h-3.5 w-3.5 text-muted-foreground" />
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{item.label}</p>
            <p className="text-xs font-semibold capitalize">{item.value}</p>
          </div>
        ))}
      </div>

      {call.hangup_source && (
        <div className="flex items-center gap-2 rounded-lg border border-border/50 bg-muted/10 px-3 py-2">
          <PhoneOff className="h-4 w-4 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">
            Call ended by: <span className="font-semibold text-foreground capitalize">{call.hangup_source}</span>
          </p>
        </div>
      )}

      {call.error && (
        <div className="flex gap-2 rounded-lg border border-red-400/30 bg-red-400/5 p-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <p className="font-mono text-xs text-red-400">{call.error}</p>
        </div>
      )}

      {/* Key Insights Section */}
      {localInsights ? (
        <div className="rounded-lg border border-border/50 bg-muted/10 p-4 space-y-4 mb-4">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="text-sm font-semibold tracking-wide">Key Insights</h3>
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Summary</p>
              <p className="text-xs">{localInsights.summary}</p>
            </div>

            {(localInsights.key_points?.length ?? 0) > 0 && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Key Points</p>
                <ol className="list-decimal pl-4 text-xs space-y-1">
                  {localInsights.key_points.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ol>
              </div>
            )}

            <div className="flex gap-2">
              <div className="rounded border px-2 py-1 text-[10px] uppercase font-medium bg-background text-muted-foreground">
                Intent: <span className="text-blue-500 font-bold">{localInsights.intent}</span>
              </div>
              <div className="rounded border px-2 py-1 text-[10px] uppercase font-medium bg-background text-muted-foreground">
                Sentiment: <span className={
                  localInsights.sentiment === "Positive" ? "text-green-500 font-bold" :
                    localInsights.sentiment === "Negative" ? "text-red-500 font-bold" : "text-yellow-500 font-bold"
                }>{localInsights.sentiment}</span>
              </div>
            </div>

            {(localInsights.objections?.length ?? 0) > 0 && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Objections</p>
                <div className="flex flex-wrap gap-1">
                  {localInsights.objections.slice(0, 4).map((obj, i) => (
                    <span key={i} className="rounded bg-red-500/10 text-red-500 px-2 py-0.5 text-[10px] font-semibold">{obj}</span>
                  ))}
                </div>
              </div>
            )}

            {(localInsights.qualification_signals?.length ?? 0) > 0 && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Qualification Signals</p>
                <div className="flex flex-wrap gap-1">
                  {localInsights.qualification_signals.slice(0, 4).map((sig, i) => (
                    <span key={i} className="rounded bg-green-500/10 text-green-500 px-2 py-0.5 text-[10px] font-semibold">{sig}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : call.transcript ? (
        <div className="rounded-lg border border-border/50 bg-muted/10 p-4 space-y-4 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-blue-500" />
            <h3 className="text-sm font-semibold tracking-wide">Key Insights</h3>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-4/6" />
          </div>
          <div className="pt-2">
            <Button size="sm" variant="secondary" onClick={onGenerateInsights} disabled={isGenerating}>
              {isGenerating ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...</> : "Generate Insights"}
            </Button>
            {errorGenerating && <p className="text-red-500 text-xs mt-2">{errorGenerating}</p>}
          </div>
        </div>
      ) : null}

      {/* ── Next Steps Section ── */}
      {localNextSteps ? (
        <div className="rounded-lg border border-border/50 bg-muted/10 p-4 space-y-3 mb-4">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-violet-500" />
            <h3 className="text-sm font-semibold tracking-wide">Next Steps</h3>
          </div>
          {localNextSteps[0] === 'No clear next step' ? (
            <p className="text-xs text-muted-foreground italic">No clear next step identified.</p>
          ) : (
            <ol className="list-decimal pl-4 text-xs space-y-1.5">
              {localNextSteps.map((step, i) => (
                <li key={i} className="text-foreground/90">{step}</li>
              ))}
            </ol>
          )}
        </div>
      ) : call.transcript ? (
        <div className="rounded-lg border border-border/50 bg-muted/10 p-4 space-y-3 mb-4">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-violet-500" />
            <h3 className="text-sm font-semibold tracking-wide">Next Steps</h3>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
          <div className="pt-1">
            <Button size="sm" variant="secondary" onClick={onGenerateNextSteps} disabled={isGeneratingNextSteps}>
              {isGeneratingNextSteps
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Generating...</>
                : 'Generate Next Steps'}
            </Button>
            {errorNextSteps && <p className="text-red-500 text-xs mt-2">{errorNextSteps}</p>}
          </div>
        </div>
      ) : null}

      <Separator className="opacity-50" />

      <TooltipProvider>
        <div>
          {call.recordingUrl && (
            <div className="mb-3 space-y-2 rounded-lg border border-border/50 bg-muted/20 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Call Recording
                </p>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild variant="ghost" size="icon-sm" className="h-7 w-7 cursor-pointer text-xs">
                      <a href={call.recordingUrl} download target="_blank" rel="noopener noreferrer">
                        <Download className="h-4 w-4" />
                      </a>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">Download</TooltipContent>
                </Tooltip>
              </div>
              <div className="flex items-center gap-2">
                <audio
                  ref={audioRef}
                  controls
                  controlsList="nodownload noplaybackrate"
                  preload="auto"
                  src={`/api/proxy/audio?url=${encodeURIComponent(call.recordingUrl!)}`}
                  className="w-full"
                  onLoadedMetadata={onLoadedMetadata}
                />
                <DropdownMenu>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="Playback speed" className="cursor-pointer">
                          <Image
                            src="/images/playbackspeed.png"
                            alt="Speed"
                            width={16}
                            height={16}
                            className="h-5 w-5 object-contain dark:invert"
                          />
                        </Button>
                      </DropdownMenuTrigger>
                    </TooltipTrigger>
                    <TooltipContent side="top">Playback Speed</TooltipContent>
                  </Tooltip>
                  <DropdownMenuContent align="end" className="w-32">
                    <DropdownMenuLabel>Playback Speed</DropdownMenuLabel>
                    <DropdownMenuRadioGroup value={playbackRate} onValueChange={onSpeedChange}>
                      <DropdownMenuRadioItem value="0.75">0.75x</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="1">1x</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="1.25">1.25x</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="1.5">1.5x</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="2">2x</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          )}

          {call.transcript ? (
            <TranscriptChat messages={parsedMessages} rawTranscript={call.transcript} />
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-border/50 bg-muted/10 p-6 text-center">
              <FileText className="mx-auto mb-2 h-6 w-6 text-muted-foreground/40" />
              <p className="text-xs text-muted-foreground">No transcript available</p>
            </div>
          )}
        </div>
      </TooltipProvider>
    </div>
  );
}

