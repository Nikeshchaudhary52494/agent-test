import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AgentConfig, AgentData, IdleConfig, ResponseConfig, EndCallConfig, TransferConfig } from "@/types/agent";

export function useAgentDetails(agentId: string) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isDeploying, setIsDeploying] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSavingToggle, setIsSavingToggle] = useState(false);
  const [useGeminiS2S, setUseGeminiS2S] = useState(false);
  const [customConfig, setCustomConfig] = useState<AgentConfig>({} as AgentConfig);
  const [agentData, setAgentData] = useState<AgentData | null>(null);

  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [isDynamic, setIsDynamic] = useState(true);
  const [isInterruptible, setIsInterruptible] = useState(true);
  const [flowItems, setFlowItems] = useState<any[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState<string[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>("Aoede");
  const [extractionConfig, setExtractionConfig] = useState<{ name: string; description: string }[]>([]);
  const [hasAdvancedExtraction, setHasAdvancedExtraction] = useState(false);
  const [hasAgentPerformance, setHasAgentPerformance] = useState(true);

  // New Call Configuration States
  const [idleConfig, setIdleConfig] = useState<IdleConfig>({
    threshold: 10,
    first: { type: 'dynamic', message: '' },
    second: { type: 'dynamic', message: '' },
    last: { message: "I'll leave you for now. Have a nice day!" }
  });
  const [responseConfig, setResponseConfig] = useState<ResponseConfig>({
    fillerPhrases: false,
    personality: "Friendly & Helpful"
  });
  const [endCallConfig, setEndCallConfig] = useState<EndCallConfig>({
    maxDuration: 600,
    enabled: true,
    condition: "",
    message: "",
    messageType: 'dynamic'
  });
  const [transferConfig, setTransferConfig] = useState<TransferConfig>({
    enabled: false,
    customApiTransfer: false,
    transfer_options: []
  });

  const fetchAgent = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`/api/voice-agents/${agentId}`);
      if (res.ok) {
        const data = await res.json();
        setAgentData(data);
        setUseGeminiS2S(data.isGeminiNative ?? true);
        
        setCustomConfig({
          customTtsProvider: data.customTtsProvider ?? "cartesia",
          customTtsVoiceId: data.customTtsVoiceId,
          customTtsVoiceName: data.customTtsVoiceName ?? "",
          customTtsSpeed: data.customTtsSpeed ?? 1.0,
          customTtsModel: data.customTtsModel ?? "sonic-3",
          customLlmProvider: data.customLlmProvider ?? "openai",
          customLlmModel: data.customLlmModel ?? "gpt-4.1-mini",
          customLlmTemperature: data.customLlmTemperature ?? 0.7,
          customLlmStreaming: data.customLlmStreaming ?? true,
          customSttProvider: data.customSttProvider ?? "deepgram_stream",
          customSttModel: data.customSttModel ?? "nova-3",
          customSttLanguage: data.customSttLanguage ?? "en",
          customSttSilenceMs: data.customSttSilenceMs ?? 100,
          customSttNoise: data.customSttNoise ?? true,
          customSttNumerals: data.customSttNumerals ?? true,
          customSttSmartFmt: data.customSttSmartFmt ?? true,
          customSttDiarize: data.customSttDiarize ?? false,
          customSttInterruption: data.customSttInterruption ?? true,
        });

        setWelcomeMessage(data.welcomeMessage || "");
        setIsDynamic(data.isDynamic);
        setIsInterruptible(data.isInterruptible);
        setFlowItems(data.flows && data.flows.length > 0 ? data.flows : []);
        setSelectedLanguage(data.languages || (data.language ? [data.language] : []));
        setSelectedVoice(data.voice && data.voice !== "unknown" ? data.voice : "Aoede");
        setExtractionConfig(data.extractionConfig || []);
        setHasAdvancedExtraction(data.hasAdvancedExtraction ?? false);
        setHasAgentPerformance(data.hasAgentPerformance ?? true);

        // New Call Configuration Fetching
        if (data.idleConfig) setIdleConfig(data.idleConfig);
        if (data.responseConfig) setResponseConfig(data.responseConfig);
        if (data.endCallConfig) setEndCallConfig(data.endCallConfig);
        if (data.transferConfig) setTransferConfig(data.transferConfig);
      }
    } catch (e) {
      console.error("Failed to load agent:", e);
    } finally {
      setIsLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    fetchAgent();
  }, [fetchAgent]);

  const handleToggleChange = async (checked: boolean) => {
    setUseGeminiS2S(checked);
    setIsSavingToggle(true);
    try {
      await fetch(`/api/voice-agents/${agentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isGeminiNative: checked }),
      });
    } catch (e) {
      console.error("Failed to persist agent mode toggle:", e);
    } finally {
      setIsSavingToggle(false);
    }
  };

  const handleTestAgent = async () => {
    setIsTesting(true);
    try {
      await fetch(`/api/voice-agents/${agentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isGeminiNative: useGeminiS2S,
          voice: useGeminiS2S ? selectedVoice : undefined,
          ...(!useGeminiS2S && customConfig),
        }),
      });
      router.push(`/voice-agents/${agentId}/test`);
    } catch (e) {
      console.error("Failed to save config before test:", e);
      router.push(`/voice-agents/${agentId}/test`);
    } finally {
      setIsTesting(false);
    }
  };

  const handleDeploy = async () => {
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
          languages: selectedLanguage,
          voice: useGeminiS2S ? selectedVoice : undefined,
          isGeminiNative: useGeminiS2S,
          extractionConfig,
          hasAdvancedExtraction,
          hasAgentPerformance,
          // New Call Configuration Saving
          idleConfig,
          responseConfig,
          endCallConfig,
          transferConfig,
          ...(!useGeminiS2S && customConfig),
        }),
      });
      if (!patchRes.ok) throw new Error("Failed to save configuration layout");

      toast.success("Agent Configuration Persisted Safely", {
        description: "Changes will take effect on the next test session.",
      });
      
      // Refresh local state to match DB
      await fetchAgent();
    } catch (e: any) {
      toast.error(e?.message || "Deployment execution failed");
    } finally {
      setIsDeploying(false);
    }
  };

  return {
    state: {
      isLoading,
      isDeploying,
      isTesting,
      isSavingToggle,
      useGeminiS2S,
      customConfig,
      agentData,
      welcomeMessage,
      isDynamic,
      isInterruptible,
      flowItems,
      selectedLanguage,
      selectedVoice,
      extractionConfig,
      hasAdvancedExtraction,
      hasAgentPerformance,
      idleConfig,
      responseConfig,
      endCallConfig,
      transferConfig,
    },

    setters: {
      setWelcomeMessage,
      setIsDynamic,
      setIsInterruptible,
      setFlowItems,
      setSelectedLanguage,
      setSelectedVoice,
      setCustomConfig,
      setExtractionConfig,
      setHasAdvancedExtraction,
      setHasAgentPerformance,
      setIdleConfig,
      setResponseConfig,
      setEndCallConfig,
      setTransferConfig,
    },

    handlers: {
      handleToggleChange,
      handleTestAgent,
      handleDeploy,
    },
  };
}
