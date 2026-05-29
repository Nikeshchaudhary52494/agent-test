"use client";

import { Info, PhoneOff, PhoneForwarded, Clock, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { IdleConfig, ResponseConfig, EndCallConfig, TransferConfig } from "@/types/agent";
import { cn } from "@/lib/utils";

interface CallConfigurationCardProps {
  idleConfig: IdleConfig;
  onIdleConfigChange: (config: IdleConfig) => void;
  responseConfig: ResponseConfig;
  onResponseConfigChange: (config: ResponseConfig) => void;
  endCallConfig: EndCallConfig;
  onEndCallConfigChange: (config: EndCallConfig) => void;
  transferConfig: TransferConfig;
  onTransferConfigChange: (config: TransferConfig) => void;
}

export default function CallConfigurationCard({
  idleConfig,
  onIdleConfigChange,
  responseConfig,
  onResponseConfigChange,
  endCallConfig,
  onEndCallConfigChange,
  transferConfig,
  onTransferConfigChange,
}: CallConfigurationCardProps) {

  const updateIdle = (updates: Partial<IdleConfig>) => {
    onIdleConfigChange({ ...idleConfig, ...updates });
  };

  const updateIdleMessage = (key: 'first' | 'second' | 'last', updates: any) => {
    const current = (idleConfig as any)[key];
    updateIdle({ [key]: { ...current, ...updates } });
  };

  const switchClass = "data-[state=checked]:bg-black dark:data-[state=checked]:bg-white transition-all";

  return (
    <Accordion type="multiple" defaultValue={[]} className="space-y-4 animate-fade-in-up">
      {/* IDLE BEHAVIOR */}
      <AccordionItem value="idle-behavior" className="border-border/50 bg-card/60 backdrop-blur-sm rounded-xl px-4 overflow-hidden border">
        <AccordionTrigger className="hover:no-underline py-4">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-slate-500/5 border border-border/40">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
            </div>
            <h4 className="text-sm font-bold tracking-tight">Idle Behavior</h4>
          </div>
        </AccordionTrigger>
        <AccordionContent className="pb-6">
          <div className="space-y-6 pt-2">
            <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-500/5 border border-slate-500/10">
              <Info className="w-3.5 h-3.5 text-slate-400 mt-0.5" />
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Configure how the agent behaves when the user is silent or idle. 
                Thresholds and multi-stage messages help maintain conversation flow.
              </p>
            </div>

            <div className="flex items-center justify-between gap-4 py-2">
              <div className="space-y-1">
                <Label className="text-xs font-bold">User Idle Threshold</Label>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                  Wait time before considering user idle
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={idleConfig.threshold}
                  onChange={(e) => updateIdle({ threshold: parseInt(e.target.value) || 0 })}
                  className="w-20 h-9 text-center font-mono border-border/40 bg-transparent"
                />
                <span className="text-[10px] text-muted-foreground font-bold uppercase">Seconds</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* First Idle Message */}
              <div className="space-y-3 p-4 rounded-xl border border-border/40 bg-white/30">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold">First Idle Message</Label>
                  <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-muted/30 border border-border/40">
                    <span className={cn("text-[9px] font-bold uppercase tracking-tighter", idleConfig.first.type === 'static' ? "text-foreground" : "text-muted-foreground/50")}>Static</span>
                    <Switch 
                      checked={idleConfig.first.type === 'dynamic'} 
                      onCheckedChange={(checked) => updateIdleMessage('first', { type: checked ? 'dynamic' : 'static' })}
                      className={switchClass}
                    />
                    <span className={cn("text-[9px] font-bold uppercase tracking-tighter", idleConfig.first.type === 'dynamic' ? "text-foreground" : "text-muted-foreground/50")}>Dynamic</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground italic leading-relaxed">
                  Triggered after {idleConfig.threshold} seconds of silence.
                </p>
                {idleConfig.first.type === 'static' && (
                  <Input 
                    value={idleConfig.first.message} 
                    onChange={(e) => updateIdleMessage('first', { message: e.target.value })}
                    placeholder="Enter message..."
                    className="h-9 text-xs bg-white/50 border-border/40"
                  />
                )}
              </div>

              {/* Second Idle Message */}
              <div className="space-y-3 p-4 rounded-xl border border-border/40 bg-white/30">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold">Second Idle Message</Label>
                  <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-muted/30 border border-border/40">
                    <span className={cn("text-[9px] font-bold uppercase tracking-tighter", idleConfig.second.type === 'static' ? "text-foreground" : "text-muted-foreground/50")}>Static</span>
                    <Switch 
                      checked={idleConfig.second.type === 'dynamic'} 
                      onCheckedChange={(checked) => updateIdleMessage('second', { type: checked ? 'dynamic' : 'static' })}
                      className={switchClass}
                    />
                    <span className={cn("text-[9px] font-bold uppercase tracking-tighter", idleConfig.second.type === 'dynamic' ? "text-foreground" : "text-muted-foreground/50")}>Dynamic</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground italic leading-relaxed">
                  Triggered after another {idleConfig.threshold} seconds of silence.
                </p>
                {idleConfig.second.type === 'static' && (
                  <Input 
                    value={idleConfig.second.message} 
                    onChange={(e) => updateIdleMessage('second', { message: e.target.value })}
                    placeholder="Enter message..."
                    className="h-9 text-xs bg-white/50 border-border/40"
                  />
                )}
              </div>
            </div>

            {/* Last Idle Message */}
            <div className="space-y-3 p-4 rounded-xl border border-border/40 bg-white/30">
              <Label className="text-xs font-bold">Last Idle Message (Auto-Hangup)</Label>
              <Input 
                value={idleConfig.last.message} 
                onChange={(e) => updateIdleMessage('last', { message: e.target.value })}
                className="h-9 text-xs bg-white/50 border-border/40"
              />
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Spoken after the final threshold. The call will <span className="font-bold text-foreground">automatically hang up</span> after this message.
              </p>
            </div>
          </div>
        </AccordionContent>
      </AccordionItem>

      {/* END CALL RULES */}
      <AccordionItem value="end-call" className="border-border/50 bg-card/60 backdrop-blur-sm rounded-xl px-4 overflow-hidden border">
        <AccordionTrigger className="hover:no-underline py-4">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-slate-500/5 border border-border/40">
              <PhoneOff className="w-3.5 h-3.5 text-slate-500" />
            </div>
            <h4 className="text-sm font-bold tracking-tight">End Call Rules</h4>
          </div>
        </AccordionTrigger>
        <AccordionContent className="pb-6">
          <div className="space-y-6 pt-2">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <Label className="text-xs font-bold">Max Call Duration</Label>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                  Total duration limit per call
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={endCallConfig.maxDuration}
                  onChange={(e) => onEndCallConfigChange({ ...endCallConfig, maxDuration: parseInt(e.target.value) || 0 })}
                  className="w-24 h-9 text-center font-mono border-border/40 bg-transparent"
                />
                <span className="text-[10px] text-muted-foreground font-bold uppercase">Seconds</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-t border-border/40 pt-6">
              <div className="space-y-1">
                <Label className="text-xs font-bold">Automatic Call Ending</Label>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                  Hang up based on specific conversation context
                </p>
              </div>
              <Switch 
                checked={endCallConfig.enabled} 
                onCheckedChange={(checked) => onEndCallConfigChange({ ...endCallConfig, enabled: checked })}
                className={switchClass}
              />
            </div>

            <div className="space-y-3">
              <Label className="text-xs font-bold">Termination Condition</Label>
              <Textarea 
                value={endCallConfig.condition}
                onChange={(e) => onEndCallConfigChange({ ...endCallConfig, condition: e.target.value })}
                placeholder="e.g. End the call when user says goodbye..."
                className="min-h-[80px] text-xs bg-white/30 border-border/40 placeholder:text-muted-foreground/30"
              />
              <p className="text-[10px] text-muted-foreground">
                Describe the specific conditions or phrases that should trigger the agent to automatically end the call
              </p>
            </div>

            <div className="space-y-3 p-4 rounded-xl border border-border/40 bg-white/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-bold">End Call Message</Label>
                  <span className="text-red-500 text-xs">*</span>
                </div>
                <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-muted/30 border border-border/40">
                  <span className={cn("text-[9px] font-bold uppercase tracking-tighter", endCallConfig.messageType === 'static' ? "text-foreground" : "text-muted-foreground/50")}>Static</span>
                  <Switch 
                    checked={endCallConfig.messageType === 'dynamic'} 
                    onCheckedChange={(checked) => onEndCallConfigChange({ ...endCallConfig, messageType: checked ? 'dynamic' : 'static' })}
                    className={switchClass}
                  />
                  <span className={cn("text-[9px] font-bold uppercase tracking-tighter", endCallConfig.messageType === 'dynamic' ? "text-foreground" : "text-muted-foreground/50")}>Dynamic</span>
                </div>
              </div>
              <Textarea 
                value={endCallConfig.message}
                onChange={(e) => onEndCallConfigChange({ ...endCallConfig, message: e.target.value })}
                placeholder={endCallConfig.messageType === 'dynamic' ? "e.g. End the call politely in the same language user is speaking" : "e.g. Thank you for calling. Have a nice day!"}
                className="min-h-[80px] text-xs bg-white/50 border-border/40"
              />
              <p className="text-[10px] text-muted-foreground italic">
                {endCallConfig.messageType === 'dynamic' 
                  ? "The AI will generate a unique goodbye based on your instruction." 
                  : "The assistant will speak this exact message before hanging up."}
              </p>
            </div>
          </div>
        </AccordionContent>
      </AccordionItem>

      {/* TRANSFER & ROUTING */}
      <AccordionItem value="transfer-routing" className="border-border/50 bg-card/60 backdrop-blur-sm rounded-xl px-4 overflow-hidden border">
        <AccordionTrigger className="hover:no-underline py-4">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-slate-500/5 border border-border/40">
              <PhoneForwarded className="w-3.5 h-3.5 text-slate-500" />
            </div>
            <h4 className="text-sm font-bold tracking-tight">Transfer & Routing</h4>
          </div>
        </AccordionTrigger>
        <AccordionContent className="pb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <Label className="text-xs font-bold">Call Transfer</Label>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                  Allow transfer to human agents
                </p>
              </div>
              <Switch 
                checked={transferConfig.enabled} 
                onCheckedChange={(checked) => onTransferConfigChange({ ...transferConfig, enabled: checked })}
                className={switchClass}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <Label className="text-xs font-bold">Custom API Transfer</Label>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                  Dynamic routing via API response
                </p>
              </div>
              <Switch 
                checked={transferConfig.customApiTransfer} 
                onCheckedChange={(checked) => onTransferConfigChange({ ...transferConfig, customApiTransfer: checked })}
                className={switchClass}
              />
            </div>
          </div>
        </AccordionContent>
      </AccordionItem>

      {/* RESPONSE BEHAVIOR */}
      <AccordionItem value="response-behavior" className="border-border/50 bg-card/60 backdrop-blur-sm rounded-xl px-4 overflow-hidden border">
        <AccordionTrigger className="hover:no-underline py-4">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-slate-500/5 border border-border/40">
              <Zap className="w-3.5 h-3.5 text-slate-500" />
            </div>
            <h4 className="text-sm font-bold tracking-tight">Response Behavior</h4>
          </div>
        </AccordionTrigger>
        <AccordionContent className="pb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <Label className="text-xs font-bold">Filler Phrases</Label>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                  Words spoken while generating responses
                </p>
              </div>
              <Switch 
                checked={responseConfig.fillerPhrases} 
                onCheckedChange={(checked) => onResponseConfigChange({ ...responseConfig, fillerPhrases: checked })}
                className={switchClass}
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold">Personality Style</Label>
              <Select 
                value={responseConfig.personality} 
                onValueChange={(val) => onResponseConfigChange({ ...responseConfig, personality: val })}
              >
                <SelectTrigger className="w-full h-9 text-[11px] bg-white/30 border-border/40 font-medium">
                  <SelectValue placeholder="Select style..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Friendly & Helpful" className="text-xs">Friendly & Helpful</SelectItem>
                  <SelectItem value="Professional & Formal" className="text-xs">Professional & Formal</SelectItem>
                  <SelectItem value="Casual & Enthusiastic" className="text-xs">Casual & Enthusiastic</SelectItem>
                  <SelectItem value="Direct & Concise" className="text-xs">Direct & Concise</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
