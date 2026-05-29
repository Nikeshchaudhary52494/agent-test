import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import LanguageSelector from "../configurations/LanguageSelector";
import VoiceSelector from "../configurations/VoiceSelector";
import ModelSelector from "../configurations/ModelSelector";
import STTSelector from "../configurations/STTSelector";

interface AssistantSettingsCardProps {
  selectedLanguage: string[];
  onLanguageChange: (vals: string[]) => void;
  customConfig: any;
  onCustomConfigChange: (updates: any) => void;
}

export default function AssistantSettingsCard({
  selectedLanguage,
  onLanguageChange,
  customConfig,
  onCustomConfigChange,
}: AssistantSettingsCardProps) {
  return (
    <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-1">
      <CardHeader>
        <CardTitle>Assistant Settings</CardTitle>
      </CardHeader>

      <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <LanguageSelector
          initialSelected={selectedLanguage}
          onChange={onLanguageChange}
        />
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
      </CardContent>
    </Card>
  );
}
