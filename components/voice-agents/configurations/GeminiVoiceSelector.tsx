"use client";

import { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AudioLines, Check, Play, Square, Loader2 } from "lucide-react";
import { toast } from "sonner";

const GEMINI_VOICES = [
  "Achernar",
  "Achird",
  "Algenib",
  "Algieba",
  "Alnilam",
  "Aoede",
  "Autonoe",
  "Callirrhoe",
  "Charon",
  "Despina",
  "Enceladus",
  "Erinome",
  "Fenrir",
  "Gacrux",
  "Iapetus",
  "Kore",
  "Laomedeia",
  "Leda",
  "Orus",
  "Pulcherrima",
  "Puck",
  "Rasalgethi",
  "Sadachbia",
  "Sadaltager",
  "Schedar",
  "Sulafat",
  "Umbriel",
  "Vindemiatrix",
  "Zephyr",
  "Zubenelgenubi",
];

export default function GeminiVoiceSelector({
  initialSelected = "Aoede",
  onChange,
}: {
  initialSelected?: string;
  onChange?: (voice: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<string>(initialSelected);

  // PREVIEW STATES
  const [loadingVoice, setLoadingVoice] = useState<string | null>(null);
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleSelect = (voice: string) => {
    setSelectedVoice(voice);
    if (onChange) onChange(voice);
  };

  const playPreview = async (e: React.MouseEvent, voice: string) => {
    e.stopPropagation();

    // 1. If currently playing this voice, stop it
    if (playingVoice === voice) {
      audioRef.current?.pause();
      setPlayingVoice(null);
      return;
    }

    try {
      setLoadingVoice(voice);

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.oncanplaythrough = null; // Prevent old audio from starting if it was loading
      }

      const audioUrl = `/api/voice/preview?voice=${voice}&v=2`;
      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      setPlayingVoice(voice);

      // Failsafe: Clear loading state after 10 seconds if audio doesn't load
      const timeoutId = setTimeout(() => {
        if (loadingVoice === voice) setLoadingVoice(null);
      }, 10000);

      audio.oncanplay = () => {
        clearTimeout(timeoutId);
        setLoadingVoice(null);
        audio.play().catch((err) => {
          console.error("Playback error:", err);
          setPlayingVoice(null);
          setLoadingVoice(null);
        });
      };

      audio.onerror = (e) => {
        const error = audio.error;
        console.error(
          "Audio error event:",
          e,
          "Error details:",
          error?.code,
          error?.message,
        );
        toast.error(`Format not supported (${error?.code || "unknown"})`);
        setPlayingVoice(null);
      };

      audio.onended = () => {
        setPlayingVoice(null);
      };
    } catch (err: any) {
      console.error("Preview error:", err);
      toast.error(err.message || "Failed to play voice preview");
      setLoadingVoice(null);
    }
  };

  return (
    <>
      {/* BUTTON */}
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="w-full h-[72px] px-4 justify-start gap-3 bg-muted/50 hover:bg-muted transition-colors rounded-xl"
      >
        <div className="p-2 border rounded-md bg-background shrink-0">
          <AudioLines className="h-4 w-4 text-primary" />
        </div>
        <div className="flex flex-col items-start text-left flex-1 overflow-hidden">
          <span className="text-sm font-semibold truncate w-full">
            Voice (Gemini Native)
          </span>
          <span className="text-xs text-muted-foreground truncate w-full mt-0.5">
            Google - {selectedVoice}
          </span>
        </div>
      </Button>

      {/* MODAL */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="!max-w-4xl w-full p-6">
          <DialogHeader>
            <DialogTitle>Select Gemini Output Voice</DialogTitle>
          </DialogHeader>

          <div className="border rounded-lg p-4 flex justify-between bg-muted/30">
            <div>
              <p className="text-sm text-muted-foreground">Active Voice</p>
              <p className="font-semibold">{selectedVoice}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Active Voice</p>
              <p className="font-semibold">{selectedVoice}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mt-4 max-h-[400px] overflow-y-auto pr-2 pb-2">
            {GEMINI_VOICES.map((voice) => (
              <div
                key={voice}
                onClick={() => handleSelect(voice)}
                className={`group border rounded-xl p-3 flex items-center justify-between cursor-pointer transition hover:bg-muted ${
                  selectedVoice === voice ? "border-primary bg-primary/5" : ""
                }`}
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <Button
                    size="icon"
                    variant="ghost"
                    className={`h-8 w-8 shrink-0 rounded-full transition-all ${
                      playingVoice === voice
                        ? "bg-primary text-primary-foreground hover:bg-primary/90"
                        : "opacity-0 group-hover:opacity-100 bg-muted-foreground/10"
                    }`}
                    onClick={(e) => playPreview(e, voice)}
                  >
                    {loadingVoice === voice ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : playingVoice === voice ? (
                      <Square className="h-3 w-3 fill-current" />
                    ) : (
                      <Play className="h-3 w-3 fill-current ml-0.5" />
                    )}
                  </Button>
                  <p className="font-medium text-sm truncate">{voice}</p>
                </div>
                {selectedVoice === voice && (
                  <Check className="w-4 h-4 text-primary shrink-0" />
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-4 border-t mt-2">
            <Button
              onClick={() => {
                if (audioRef.current) audioRef.current.pause();
                setPlayingVoice(null);
                setOpen(false);
              }}
              className="bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black shadow-sm"
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
