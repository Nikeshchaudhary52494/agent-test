import { useState, useRef, useCallback } from "react";
import { toast } from "sonner";
import { Voice } from "@/components/voice-agents/voice-selector/voices.data";

export function useVoicePreview() {
  const [loadingVoice, setLoadingVoice] = useState<string | null>(null);
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setPlayingVoice(null);
  }, []);

  const playPreview = useCallback(async (e: React.MouseEvent, voice: Voice) => {
    e.stopPropagation();

    // 1. If currently playing this voice, stop it
    if (playingVoice === voice.id) {
      stopPreview();
      return;
    }

    try {
      setLoadingVoice(voice.id);

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.oncanplaythrough = null;
      }

      // Previews are only implemented for Sarvam currently
      if (voice.provider !== "Sarvam") {
        toast.info("Previews for this provider are not available yet.");
        setLoadingVoice(null);
        return;
      }

      const audioUrl = `/api/voice/sarvam-preview?voice=${voice.id}&model=${voice.model}`;
      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      setPlayingVoice(voice.id);

      const timeoutId = setTimeout(() => {
        setLoadingVoice((prev) => (prev === voice.id ? null : prev));
      }, 15000); // 15s timeout for Sarvam API

      audio.oncanplay = () => {
        clearTimeout(timeoutId);
        setLoadingVoice(null);
        audio.play().catch(err => {
          console.error("Playback error:", err);
          setPlayingVoice(null);
          setLoadingVoice(null);
        });
      };

      audio.onerror = (e) => {
        console.error("Audio error event:", e);
        toast.error("Failed to load voice preview");
        setPlayingVoice(null);
        setLoadingVoice(null);
      };

      audio.onended = () => {
        setPlayingVoice(null);
      };
    } catch (err: any) {
      console.error("Preview error:", err);
      toast.error(err.message || "Failed to play voice preview");
      setLoadingVoice(null);
    }
  }, [playingVoice, stopPreview]);

  return {
    loadingVoice,
    playingVoice,
    playPreview,
    stopPreview,
  };
}
