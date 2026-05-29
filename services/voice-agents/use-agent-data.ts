"use client";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export function useAgentData(agentId: string) {
  const [isLoading, setIsLoading] = useState(true);
  const [isDeploying, setIsDeploying] = useState(false);
  const [useGeminiS2S, setUseGeminiS2S] = useState(false);
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [isDynamic, setIsDynamic] = useState(true);
  const [isInterruptible, setIsInterruptible] = useState(true);
  const [flowItems, setFlowItems] = useState<any[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState<string[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>("Aoede");

  useEffect(() => {
    async function fetchAgent() {
      try {
        const res = await fetch(`/api/voice-agents/${agentId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.isGeminiNative) setUseGeminiS2S(true);
          setWelcomeMessage(data.welcomeMessage || "");
          setIsDynamic(data.isDynamic);
          setIsInterruptible(data.isInterruptible);
          setFlowItems(data.flows && data.flows.length > 0 ? data.flows : []);
          setSelectedLanguage(data.language ? [data.language] : []);
          setSelectedVoice(
            data.voice && data.voice !== "unknown" ? data.voice : "Aoede",
          );
        }
      } catch (e) {
        console.error("Failed to load agent:", e);
      } finally {
        setIsLoading(false);
      }
    }
    fetchAgent();
  }, [agentId]);

  async function handleDeploy() {
    try {
      setIsDeploying(true);
      const patchRes = await fetch(`/api/voice-agents/${agentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          welcomeMessage,
          isDynamic,
          isInterruptible,
          flows: flowItems,
          language: selectedLanguage[0],
          voice: selectedVoice,
        }),
      });
      if (!patchRes.ok) throw new Error("Failed to save configuration layout");
      toast.success("Agent Configuration Persisted Safely");
    } catch (e: any) {
      toast.error(e?.message || "Deployment execution failed");
    } finally {
      setIsDeploying(false);
    }
  }

  return {
    states: {
      isLoading,
      isDeploying,
      useGeminiS2S,
      welcomeMessage,
      isDynamic,
      isInterruptible,
      flowItems,
      selectedLanguage,
      selectedVoice,
    },
    setters: {
      setUseGeminiS2S,
      setWelcomeMessage,
      setIsDynamic,
      setIsInterruptible,
      setFlowItems,
      setSelectedLanguage,
      setSelectedVoice,
    },
    handleDeploy,
  };
}
