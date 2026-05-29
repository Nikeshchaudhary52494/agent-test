"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, AudioLines, Play, Square, Loader2 } from "lucide-react";
import { VOICES, Voice } from "../voice-selector/voices.data";
import { useVoicePreview } from "@/hooks/useVoicePreview";

interface VoiceSelectorProps {
  config: Record<string, string | number | boolean | null | undefined>;
  onChange: (
    updates: Record<string, string | number | boolean | undefined>,
  ) => void;
}

export default function VoiceSelector({
  config,
  onChange,
}: VoiceSelectorProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>(
    config?.customTtsProvider === "sarvam" ? "Sarvam" : "Cartesia",
  );
  const [fetchedCartesiaVoices, setFetchedCartesiaVoices] = useState<Voice[]>(
    [],
  );
  const [isFetching, setIsFetching] = useState(false);

  const provider =
    config?.customTtsProvider === "sarvam" ? "Sarvam" : "Cartesia";
  const voiceId = String(config?.customTtsVoiceId || "");
  const voiceName = String(config?.customTtsVoiceName || "");

  const { loadingVoice, playingVoice, playPreview, stopPreview } =
    useVoicePreview();

  useEffect(() => {
    async function fetchVoices() {
      if (activeTab !== "Cartesia") return;
      setIsFetching(true);
      try {
        const res = await fetch("/api/voice-agents/cartesia-voices");
        if (res.ok) {
          const data = await res.json();
          const mapped: Voice[] = data.map((v: any) => ({
            id: v.id,
            name: v.name,
            provider: "Cartesia",
            model: "sonic-3",
            tags: [v.language, ...(v.is_public ? ["public"] : ["custom"])],
          }));
          setFetchedCartesiaVoices(mapped);
        }
      } catch (e) {
        console.error("Failed to fetch Cartesia voices:", e);
      } finally {
        setIsFetching(false);
      }
    }
    if (open) fetchVoices();
  }, [activeTab, open]);

  const displayedVoices = useMemo(() => {
    if (activeTab === "Cartesia" && fetchedCartesiaVoices.length > 0) {
      return fetchedCartesiaVoices;
    }
    return VOICES[activeTab] || [];
  }, [activeTab, fetchedCartesiaVoices]);

  const handleSelect = useCallback(
    (voice: Voice) => {
      onChange({
        customTtsProvider: voice.provider.toLowerCase(),
        customTtsVoiceId: voice.id,
        customTtsVoiceName: voice.name,
        customTtsModel: voice.model,
      });
    },
    [onChange],
  );

  const handleClose = useCallback(() => {
    stopPreview();
    setOpen(false);
  }, [stopPreview]);

  return (
    <>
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
            Voice (TTS)
          </span>
          <span className="text-xs text-muted-foreground truncate w-full mt-0.5">
            {voiceName ? `${provider} - ${voiceName}` : "Not configured"}
          </span>
        </div>
        {!voiceId && (
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 ml-auto" />
        )}
      </Button>

      <Dialog open={open} onOpenChange={(val) => !val && handleClose()}>
        <DialogContent className="!max-w-6xl w-full p-6">
          <DialogHeader>
            <DialogTitle>Voice Configuration</DialogTitle>
          </DialogHeader>

          {voiceId && (
            <div className="border rounded-lg p-4 flex justify-between bg-muted/30">
              <div>
                <p className="text-sm text-muted-foreground">Voice Provider</p>
                <p className="font-medium">{provider}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Selected Voice</p>
                <p className="font-medium">{voiceName || voiceId}</p>
              </div>
            </div>
          )}

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              {Object.keys(VOICES).map((tab) => (
                <TabsTrigger key={tab} value={tab}>
                  {tab}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="grid grid-cols-2 gap-4 mt-4 max-h-[400px] overflow-y-auto pr-1">
            {isFetching ? (
              <div className="col-span-2 text-center py-8 text-muted-foreground">
                Fetching voices...
              </div>
            ) : (
              displayedVoices.map((voice) => (
                <VoiceItem
                  key={voice.id}
                  voice={voice}
                  isSelected={voiceId === voice.id}
                  isLoading={loadingVoice === voice.id}
                  isPlaying={playingVoice === voice.id}
                  onSelect={handleSelect}
                  onPreview={playPreview}
                />
              ))
            )}
          </div>

          <div className="flex justify-end pt-4">
            <Button
              onClick={handleClose}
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

interface VoiceItemProps {
  voice: Voice;
  isSelected: boolean;
  isLoading: boolean;
  isPlaying: boolean;
  onSelect: (voice: Voice) => void;
  onPreview: (e: React.MouseEvent, voice: Voice) => void;
}

function VoiceItem({
  voice,
  isSelected,
  isLoading,
  isPlaying,
  onSelect,
  onPreview,
}: VoiceItemProps) {
  return (
    <div
      onClick={() => onSelect(voice)}
      className={`group border rounded-xl p-4 cursor-pointer transition hover:bg-muted ${
        isSelected ? "border-black dark:border-white bg-muted/50" : ""
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 overflow-hidden">
          <Button
            size="icon"
            variant="ghost"
            className={`h-9 w-9 shrink-0 rounded-full transition-all ${
              isPlaying
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-muted-foreground/10"
            }`}
            onClick={(e) => onPreview(e, voice)}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isPlaying ? (
              <Square className="h-3 w-3 fill-current" />
            ) : (
              <Play className="h-3 w-3 fill-current ml-0.5" />
            )}
          </Button>
          <div className="overflow-hidden">
            <p className="font-medium truncate">{voice.name}</p>
            <p className="text-sm text-muted-foreground">{voice.provider}</p>
          </div>
        </div>
        <div
          className={`w-4 h-4 rounded-full border ${
            isSelected
              ? "bg-black border-black dark:bg-white dark:border-white"
              : ""
          }`}
        />
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        {voice.tags.map((tag) => (
          <Badge key={tag} variant="secondary">
            {tag}
          </Badge>
        ))}
      </div>
    </div>
  );
}
