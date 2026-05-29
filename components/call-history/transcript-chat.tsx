"use client";

import { useCallback } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ParsedMessage } from "@/lib/transcript/parse-transcript";

type TranscriptChatProps = {
  messages: ParsedMessage[];
  rawTranscript: string;
};

async function writeClipboard(text: string) {
  await navigator.clipboard.writeText(text);
}

function formatTranscriptForClipboard(messages: ParsedMessage[], rawTranscript: string) {
  if (messages.length === 0) return rawTranscript;
  return messages
    .map((m) => {
      const label = m.sender === "user" ? "User" : "Bot";
      const ts = m.timestamp ? ` (${m.timestamp})` : "";
      return `${label}${ts}: ${m.message}`;
    })
    .join("\n\n");
}

export function TranscriptChat({ messages, rawTranscript }: TranscriptChatProps) {
  const onCopyTranscript = useCallback(async () => {
    try {
      const formatted = formatTranscriptForClipboard(messages, rawTranscript);
      await writeClipboard(formatted);
      toast.success("Transcript copied");
    } catch {
      toast.error("Failed to copy transcript");
    }
  }, [messages, rawTranscript]);

  const onCopyMessage = useCallback(async (text: string) => {
    try {
      await writeClipboard(text);
      toast.success("Message copied");
    } catch {
      toast.error("Failed to copy message");
    }
  }, []);

  return (
    <div className="rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/40">
        <p className="text-xs font-semibold uppercase tracking-wider">
          Transcript
        </p>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="h-7 w-7 cursor-pointer"
                onClick={onCopyTranscript}
                disabled={!rawTranscript.trim()}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">Copy Transcript</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <div className="p-3 max-h-64 overflow-y-auto space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              "flex items-end gap-2",
              msg.sender === "user" ? "justify-end" : "justify-start"
            )}
          >
            {msg.sender !== "user" && (
              <div className="shrink-0 size-7 rounded-full bg-background/70 border border-border/50 overflow-hidden">
                <Image
                  src="/images/agent.png"
                  alt="Agent"
                  width={28}
                  height={28}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div
              className={cn(
                "max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed wrap-break-word whitespace-pre-wrap",
                msg.sender === "user"
                  ? "bg-foreground text-background"
                  : "bg-background/60 border border-border/50 text-foreground"
              )}
            >
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">{msg.message}</div>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className={cn(
                    "shrink-0 cursor-pointer",
                    msg.sender === "user"
                      ? "text-background/80 hover:text-background hover:bg-background/10"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() => onCopyMessage(msg.message)}
                  aria-label="Copy message"
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </div>

              {msg.timestamp && (
                <div
                  className={cn(
                    "mt-1 text-[10px]",
                    msg.sender === "user" ? "text-background/70" : "text-muted-foreground"
                  )}
                >
                  {msg.timestamp}
                </div>
              )}
            </div>
            {msg.sender === "user" && (
              <div className="shrink-0 size-7 rounded-full bg-background/70 border border-border/50 overflow-hidden">
                <Image
                  src="/images/user.png"
                  alt="User"
                  width={28}
                  height={28}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
          </div>
        ))}

        {messages.length === 0 && (
          <p className="text-xs text-muted-foreground">No transcript available</p>
        )}
      </div>
    </div>
  );
}

