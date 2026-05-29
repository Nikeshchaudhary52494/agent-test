"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import LanguageSelector from "@/components/voice-agents/configurations/LanguageSelector";
import VoiceSelector from "@/components/voice-agents/configurations/VoiceSelector";
import GeminiVoiceSelector from "@/components/voice-agents/configurations/GeminiVoiceSelector";
import ModelSelector from "@/components/voice-agents/configurations/ModelSelector";
import STTSelector from "@/components/voice-agents/configurations/STTSelector";

type CustomConfig = Record<
  string,
  string | number | boolean | null | undefined
>;

interface SettingsCardProps {
  useGeminiS2S: boolean;
  setUseGeminiS2S: (checked: boolean) => void;
  selectedLanguage: string[];
  setSelectedLanguage: (vals: string[]) => void;
  selectedVoice: string;
  setSelectedVoice: (voice: string) => void;
  customConfig?: CustomConfig;
  onCustomConfigChange?: (
    updates: Record<string, string | number | boolean | undefined>,
  ) => void;
}

export function SettingsCard({
  useGeminiS2S,
  setUseGeminiS2S,
  selectedLanguage,
  setSelectedLanguage,
  selectedVoice,
  setSelectedVoice,
  customConfig = {},
  onCustomConfigChange = () => { },
}: SettingsCardProps) {
  return (
    <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-1">
      <CardHeader className="flex flex-row items-center justify-between pb-4">
        <CardTitle>Assistant Settings</CardTitle>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium">Gemini Native S2S</span>
          <Switch
            checked={useGeminiS2S}
            onCheckedChange={setUseGeminiS2S}
            className="data-[state=checked]:bg-black dark:data-[state=checked]:bg-white"
          />
        </div>
      </CardHeader>
      <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <LanguageSelector
          initialSelected={selectedLanguage}
          onChange={setSelectedLanguage}
        />
        {useGeminiS2S ? (
          <GeminiVoiceSelector
            initialSelected={selectedVoice}
            onChange={setSelectedVoice}
          />
        ) : (
          <>
            <VoiceSelector
              config={customConfig}
              onChange={onCustomConfigChange}
            />
            <ModelSelector
              config={customConfig}
              onChange={onCustomConfigChange}
            />
            <STTSelector
              config={customConfig}
              onChange={onCustomConfigChange}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
