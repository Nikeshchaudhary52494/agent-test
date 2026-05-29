"use client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Check } from "lucide-react";
import Link from "next/link";

interface Agent {
  id: string | number;
  name: string;
}

interface PhoneNumber {
  id: string | number;
  phone_number: string;
  label?: string;
}

interface Step1CampaignConfigProps {
  // Campaign basics
  name: string;
  setName: (v: string) => void;
  campaignType: "batch" | "webhook";
  setCampaignType: (v: "batch" | "webhook") => void;
  agentId: string;
  setAgentId: (v: string) => void;
  agents: Agent[];

  // Scheduling
  concurrencyLimit: number;
  setConcurrencyLimit: (v: number) => void;
  retryScheduleType: "immediate" | "next_day";
  setRetryScheduleType: (v: "immediate" | "next_day") => void;
  dailyStartTime: string;
  setDailyStartTime: (v: string) => void;
  dailyStopTime: string;
  setDailyStopTime: (v: string) => void;
  timezone: string;
  setTimezone: (v: string) => void;
  rescheduleEnabled: boolean;
  setRescheduleEnabled: (v: boolean) => void;

  // Number pool
  availableNumbers: PhoneNumber[];
  outboundNumbers: string[];
  setOutboundNumbers: (v: string[]) => void;
  callsPerNumber: number;
  setCallsPerNumber: (v: number) => void;

  // Actions
  isSubmitting: boolean;
  onNext: () => void;
  isWorkspaceReady: boolean;
}

export function Step1CampaignConfig({
  name, setName,
  campaignType, setCampaignType,
  agentId, setAgentId,
  agents,
  concurrencyLimit, setConcurrencyLimit,
  retryScheduleType, setRetryScheduleType,
  dailyStartTime, setDailyStartTime,
  dailyStopTime, setDailyStopTime,
  timezone, setTimezone,
  rescheduleEnabled, setRescheduleEnabled,
  availableNumbers,
  outboundNumbers, setOutboundNumbers,
  callsPerNumber, setCallsPerNumber,
  isSubmitting,
  onNext,
  isWorkspaceReady,
}: Step1CampaignConfigProps) {
  const canProceed = !!name && !!agentId && outboundNumbers.length > 0 && isWorkspaceReady;

  return (
    <div className="pt-6 space-y-6">
      {/* Campaign Name */}
      <div className="space-y-2">
        <Label>Campaign Name</Label>
        <Input
          placeholder="e.g. Weekly Payment Reminders"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      {/* Campaign Type */}
      <div className="space-y-3">
        <Label>Campaign Type</Label>
        <div className="grid grid-cols-2 gap-4">
          <div
            className={`border rounded-lg p-4 cursor-pointer transition-all ${
              campaignType === "batch"
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border hover:bg-muted/50"
            }`}
            onClick={() => setCampaignType("batch")}
          >
            <div className="font-semibold text-sm mb-1">Batch / CSV</div>
            <div className="text-xs text-muted-foreground">
              Upload a CSV file and launch calls immediately or schedule them.
            </div>
          </div>
          <div
            className={`border rounded-lg p-4 cursor-pointer transition-all ${
              campaignType === "webhook"
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border hover:bg-muted/50"
            }`}
            onClick={() => setCampaignType("webhook")}
          >
            <div className="font-semibold text-sm mb-1">Webhook API</div>
            <div className="text-xs text-muted-foreground">
              Continuously ingest leads via an API endpoint and dial them instantly.
            </div>
          </div>
        </div>
      </div>

      {/* Voice Agent Selector */}
      <div className="space-y-2">
        <Label>Voice Agent</Label>
        <select
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
          value={agentId}
          onChange={(e) => setAgentId(e.target.value)}
        >
          <option value="">Select Agent...</option>
          {agents.map((a) => (
            <option key={a.id} value={String(a.id)}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* Automation & Scheduling */}
      <div className="space-y-4 pt-4 border-t border-border/50">
        <div>
          <h3 className="text-sm font-bold text-foreground">Automation &amp; Scheduling</h3>
          <p className="text-xs text-muted-foreground">
            Configure when the campaign runs and how it handles retries.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label className="text-sm font-bold">Concurrent Call Limit</Label>
            <Input
              type="number"
              min={1}
              max={5}
              value={concurrencyLimit}
              onChange={(e) => setConcurrencyLimit(Number(e.target.value))}
              className="bg-background/50 h-9"
            />
            <p className="text-[11px] text-muted-foreground">Max simultaneous active calls.</p>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-bold">Retry Strategy</Label>
            <select
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm ring-offset-background"
              value={retryScheduleType}
              onChange={(e) => setRetryScheduleType(e.target.value as "immediate" | "next_day")}
            >
              <option value="immediate">Immediate (Based on delay)</option>
              <option value="next_day">Next Day (24h later)</option>
            </select>
            <p className="text-[11px] text-muted-foreground">
              When a failed lead is put back in queue.
            </p>
          </div>
        </div>

        {/* Daily Window */}
        <div className="space-y-2">
          <Label className="text-sm font-bold">Daily Execution Window</Label>
          <div className="flex items-center gap-2">
            <Input
              type="time"
              value={dailyStartTime}
              onChange={(e) => setDailyStartTime(e.target.value)}
              className="bg-background/50 h-9"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="time"
              value={dailyStopTime}
              onChange={(e) => setDailyStopTime(e.target.value)}
              className="bg-background/50 h-9"
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Calls will only be dispatched during this local time window.
          </p>
        </div>

        {/* Timezone */}
        <div className="space-y-2">
          <Label className="text-sm font-bold">Campaign Timezone</Label>
          <select
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm ring-offset-background"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          >
            <option value="UTC">UTC (GMT+0)</option>
            <option value="Asia/Kolkata">India (GMT+5:30)</option>
            <option value="America/New_York">Eastern Time (EST)</option>
            <option value="America/Chicago">Central Time (CST)</option>
            <option value="America/Denver">Mountain Time (MST)</option>
            <option value="America/Los_Angeles">Pacific Time (PST)</option>
            <option value="Europe/London">London (GMT+0/1)</option>
          </select>
          <p className="text-[11px] text-muted-foreground">
            All execution windows and retry schedules follow this timezone.
          </p>
        </div>

        {/* Rescheduling toggle */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/50">
          <div>
            <div className="text-sm font-bold">Allow In-Call Rescheduling</div>
            <div className="text-[11px] text-muted-foreground">
              Enables the AI agent to reschedule follow-ups during the call.
            </div>
          </div>
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
            checked={rescheduleEnabled}
            onChange={(e) => setRescheduleEnabled(e.target.checked)}
          />
        </div>

        {/* Number Pool */}
        <div className="space-y-4 pt-4 border-t border-border/50">
          <div>
            <h3 className="text-sm font-bold text-foreground">Number Rotation &amp; Pool</h3>
            <p className="text-[11px] text-muted-foreground">
              Select at least one number to use for this campaign.
            </p>
          </div>
          
          {availableNumbers.length > 0 ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold">Available Numbers</Label>
                <div className="grid grid-cols-2 gap-2">
                  {availableNumbers.map((num) => (
                    <div
                      key={num.id}
                      className="flex items-center gap-2 p-2 rounded-md border border-border/50 bg-card/50 hover:bg-muted/30 transition-colors"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                        checked={outboundNumbers.includes(String(num.id))}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setOutboundNumbers([...outboundNumbers, String(num.id)]);
                          } else {
                            setOutboundNumbers(outboundNumbers.filter((n) => n !== String(num.id)));
                          }
                        }}
                      />
                      <div className="text-xs font-medium">{num.label || num.phone_number}</div>
                    </div>
                  ))}
                </div>
              </div>
              
              {outboundNumbers.length > 1 && (
                <div className="space-y-2">
                  <Label className="text-xs font-bold">Rotate Every (Calls)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={callsPerNumber}
                    onChange={(e) => setCallsPerNumber(Number(e.target.value))}
                    className="bg-background/50 h-9 max-w-[100px]"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Change the caller ID after this many successful dials.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-lg border border-dashed border-yellow-500/30 bg-yellow-500/5 text-center">
              <p className="text-sm text-yellow-500 font-medium mb-2">No phone numbers found</p>
              <p className="text-xs text-muted-foreground mb-4">
                You need at least one phone number in your Omnidimension account to create a campaign.
              </p>
              <Button variant="outline" size="sm" asChild className="h-8 text-xs border-yellow-500/30 hover:bg-yellow-500/10">
                <Link href="/phone-numbers">Buy or Manage Numbers</Link>
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex justify-between items-center pt-6 border-t border-border/50">
        <Button
          variant="outline"
          asChild
          className="h-10 px-6 font-bold border-border/50 hover:bg-muted/20"
        >
          <Link href="/campaigns">Cancel</Link>
        </Button>
        <Button
          onClick={onNext}
          disabled={isSubmitting || !canProceed}
          className="h-10 px-6 bg-[#00cfc1] hover:bg-[#00cfc1]/90 text-black font-bold flex items-center gap-2 rounded-lg"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {campaignType === "webhook" ? "Create Campaign" : "Next"}
          {campaignType === "webhook" ? <Check className="h-4 w-4" /> : "→"}
        </Button>
      </div>
    </div>
  );
}
