"use client";

import { useState, useMemo, useCallback } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { AlertCircle, Ear } from "lucide-react";
import { STT_PROVIDERS, PROVIDER_DEFAULTS, LANGUAGES, MODELS } from "../stt-selector/stt.data";

interface STTSelectorProps {
  config: Record<string, string | number | boolean | null | undefined>;
  onChange: (updates: Record<string, string | number | boolean | undefined>) => void;
}

export default function STTSelector({ config, onChange }: STTSelectorProps) {
  const [open, setOpen] = useState(false);

  const provider = String(config?.customSttProvider || "deepgram_stream");
  const model = String(config?.customSttModel || "nova-3");
  const language = String(config?.customSttLanguage || "English");
  const silenceMs = Number(config?.customSttSilenceMs ?? 100);
  const numerals = Boolean(config?.customSttNumerals ?? true);
  const smartFmt = Boolean(config?.customSttSmartFmt ?? true);
  const diarize = Boolean(config?.customSttDiarize ?? false);

  const currentProviderLabel = useMemo(() => 
    STT_PROVIDERS.find((p) => p.value === provider)?.label || provider,
    [provider]
  );

  const handleProviderChange = useCallback((val: string) => {
    const defaults = PROVIDER_DEFAULTS[val] ?? PROVIDER_DEFAULTS.deepgram_stream;
    onChange({
      customSttProvider: val,
      customSttModel: defaults.model,
      customSttLanguage: defaults.language,
    });
  }, [onChange]);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="w-full h-[72px] px-4 justify-start gap-3 bg-muted/50 hover:bg-muted transition-colors rounded-xl"
      >
        <div className="p-2 border rounded-md bg-background shrink-0">
          <Ear className="h-4 w-4 text-primary" />
        </div>
        <div className="flex flex-col items-start text-left flex-1 overflow-hidden">
          <span className="text-sm font-semibold truncate w-full">Transcription (STT)</span>
          <span className="text-xs text-muted-foreground truncate w-full mt-0.5">
            {provider ? `${currentProviderLabel} - ${language}` : "Not configured"}
          </span>
        </div>
        {!provider && <AlertCircle className="w-4 h-4 text-red-500 shrink-0 ml-auto" />}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="!max-w-5xl w-full p-0 overflow-hidden">
          <div className="px-6 py-4 border-b">
            <DialogTitle className="text-lg font-semibold">Speech-to-Text Configuration</DialogTitle>
          </div>

          <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label>Provider</Label>
                    <Select value={provider} onValueChange={handleProviderChange}>
                      <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {STT_PROVIDERS.map((p) => (
                          <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-6">
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <Label>Silence Timeout</Label>
                        <span>{silenceMs} ms</span>
                      </div>
                      <Slider
                        value={[silenceMs]}
                        onValueChange={(val: number[]) => onChange({ customSttSilenceMs: val[0] })}
                        min={0}
                        max={1500}
                        step={50}
                      />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>0 ms</span>
                        <span>1500 ms</span>
                      </div>
                    </div>

                    <ConfigToggle
                      label="Noise Reduction"
                      description="Reduce background noise during transcription"
                      checked={Boolean(config?.customSttNoise ?? true)}
                      onCheckedChange={(val: boolean) => onChange({ customSttNoise: val })}
                    />
                  </div>

                  {provider === "deepgram_stream" && (
                    <DeepgramSpecifics 
                      smartFmt={smartFmt} 
                      numerals={numerals} 
                      onChange={onChange} 
                    />
                  )}
                </div>

                <div className="space-y-6 pl-6">
                  <div>
                    <p className="text-sm font-medium mb-4">{currentProviderLabel} Configuration</p>
                    
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Language</Label>
                        <Select
                          value={language}
                          onValueChange={(val) => onChange({ customSttLanguage: val })}
                        >
                          <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {(provider === "sarvam" ? LANGUAGES.sarvam : LANGUAGES.full).map((lang) => (
                              <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <ProviderModelSelect 
                        provider={provider} 
                        model={model} 
                        onChange={onChange} 
                      />

                      {(provider === "deepgram_stream" || provider === "soniox") && (
                        <ConfigToggle
                          label="Speaker Diarization"
                          description="Identify who is speaking"
                          checked={diarize}
                          onCheckedChange={(val: boolean) => onChange({ customSttDiarize: val })}
                        />
                      )}
                    </div>
                  </div>
                </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t px-6 py-4 bg-muted/30">
            <Button
              onClick={() => setOpen(false)}
              className="bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black"
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface DeepgramSpecificsProps {
  smartFmt: boolean;
  numerals: boolean;
  onChange: (updates: any) => void;
}

function DeepgramSpecifics({ smartFmt, numerals, onChange }: DeepgramSpecificsProps) {
  return (
    <>

      <ConfigToggle
        label="Smart Format"
        description="Apply punctuation and capitalization"
        checked={smartFmt}
        onCheckedChange={(val: boolean) => onChange({ customSttSmartFmt: val })}
      />

      <ConfigToggle
        label="Numerals"
        description="Convert number words to digits"
        checked={numerals}
        onCheckedChange={(val: boolean) => onChange({ customSttNumerals: val })}
      />
    </>
  );
}

interface ProviderModelSelectProps {
  provider: string;
  model: string;
  onChange: (updates: any) => void;
}

function ProviderModelSelect({ provider, model, onChange }: ProviderModelSelectProps) {
  const options = useMemo(() => {
    if (provider === "deepgram_stream") return MODELS.deepgram;
    if (provider === "soniox") return MODELS.soniox;
    if (provider === "sarvam") return MODELS.sarvam;
    return null;
  }, [provider]);

  if (!options) return null;

  return (
    <div className="space-y-2">
      <Label>Model</Label>
      <Select value={model} onValueChange={(val: string) => onChange({ customSttModel: val })}>
        <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((m) => (
            <SelectItem key={m} value={m}>{m}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface ConfigToggleProps {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (val: boolean) => void;
}

function ConfigToggle({ label, description, checked, onCheckedChange }: ConfigToggleProps) {
  return (
    <div className="flex items-center justify-between border rounded-lg px-4 py-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
