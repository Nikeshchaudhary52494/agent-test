"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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

import { AlertCircle, BrainCircuit } from "lucide-react";

const providers = ["openai"];

const models: Record<string, string[]> = {
  openai: [
    "gpt-3.5-turbo",
    "gpt-4.1-mini",
    "gpt-4.1-nano",
    "gpt-4o",
    "gpt-4o-mini",
  ],
};

export default function ModelSelector({
  config,
  onChange,
}: {
  config: any;
  onChange: (updates: any) => void;
}) {
  const [open, setOpen] = useState(false);

  const provider = config?.customLlmProvider || "openai";
  const model = config?.customLlmModel || "gpt-4.1-mini";
  const temperature = config?.customLlmTemperature ?? 0.7;
  const streaming = config?.customLlmStreaming ?? true;

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="w-full h-[72px] px-4 justify-start gap-3 bg-muted/50 hover:bg-muted transition-colors rounded-xl"
      >
        <div className="p-2 border rounded-md bg-background shrink-0">
          <BrainCircuit className="h-4 w-4 text-primary" />
        </div>
        <div className="flex flex-col items-start text-left flex-1 overflow-hidden">
          <span className="text-sm font-semibold truncate w-full">
            AI Model (LLM)
          </span>
          <span className="text-xs text-muted-foreground truncate w-full mt-0.5">
            {model ? `OpenAI - ${model}` : "Not configured"}
          </span>
        </div>

        {!model && (
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 ml-auto" />
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="!max-w-6xl w-full p-6">
          <DialogHeader>
            <DialogTitle>Language Model Configuration</DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            <div className="space-y-2">
              <Label>Provider</Label>
              <Select
                value={provider}
                onValueChange={(val) => onChange({ customLlmProvider: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select provider" />
                </SelectTrigger>
                <SelectContent>
                  {providers.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p === "openai" ? "OpenAI" : p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Model</Label>
              <Select
                value={model}
                onValueChange={(val) => onChange({ customLlmModel: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select model" />
                </SelectTrigger>
                <SelectContent>
                  {models[provider]?.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Temperature: {temperature.toFixed(2)}</Label>
              <Slider
                value={[temperature]}
                onValueChange={(val) =>
                  onChange({ customLlmTemperature: val[0] })
                }
                max={1}
                step={0.01}
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>0</span>
                <span>1</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <Label>Enable Streaming</Label>
              <Switch
                checked={streaming}
                onCheckedChange={(val) =>
                  onChange({ customLlmStreaming: val })
                }
              />
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <Button
              onClick={() => setOpen(false)}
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
