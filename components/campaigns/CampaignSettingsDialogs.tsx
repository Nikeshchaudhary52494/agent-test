"use client";
import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Loader2, AlertCircle } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CampaignSettingsDialogsProps {
  campaign: any;
  onUpdate: (updatedFields: any) => Promise<void>;
  isOpen: boolean;
  onClose: () => void;
  type: "retry" | "reschedule" | "time" | "concurrency";
}

export function CampaignSettingsDialogs({
  campaign,
  onUpdate,
  isOpen,
  onClose,
  type,
}: CampaignSettingsDialogsProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<any>({
    retry_enabled: campaign?.retry_enabled ?? true,
    retry_limit: campaign?.retry_limit ?? 3,
    retry_delay_minutes: campaign?.retry_delay_minutes ?? 10,
    retry_schedule_type: campaign?.retry_schedule_type ?? "immediate",
    reschedule_enabled: campaign?.reschedule_enabled ?? true,
    daily_start_time: campaign?.daily_start_time ?? "09:00",
    daily_stop_time: campaign?.daily_stop_time ?? "18:00",
    timezone: campaign?.timezone ?? "UTC",
    concurrency_limit: campaign?.concurrency_limit ?? 1,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      let fieldsToUpdate = {};
      if (type === "retry") {
        fieldsToUpdate = {
          retry_enabled: formData.retry_enabled,
          retry_limit: parseInt(formData.retry_limit),
          retry_delay_minutes: parseInt(formData.retry_delay_minutes),
          retry_schedule_type: formData.retry_schedule_type,
        };
      } else if (type === "reschedule") {
        fieldsToUpdate = {
          reschedule_enabled: formData.reschedule_enabled,
        };
      } else if (type === "time") {
        fieldsToUpdate = {
          daily_start_time: formData.daily_start_time,
          daily_stop_time: formData.daily_stop_time,
          timezone: formData.timezone,
        };
      } else if (type === "concurrency") {
        fieldsToUpdate = {
          concurrency_limit: parseInt(formData.concurrency_limit),
        };
      }

      await onUpdate(fieldsToUpdate);
      onClose();
    } catch (error) {
      console.error("Update failed:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderContent = () => {
    switch (type) {
      case "retry":
        return (
          <div className="space-y-6 py-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/50">
              <div className="space-y-0.5">
                <Label className="text-sm font-bold">Enable Auto Retry</Label>
                <p className="text-xs text-muted-foreground">Automatically retry failed calls.</p>
              </div>
              <Switch
                checked={formData.retry_enabled}
                onCheckedChange={(checked) => setFormData({ ...formData, retry_enabled: checked })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Retry Limit</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={formData.retry_limit}
                  onChange={(e) => setFormData({ ...formData, retry_limit: e.target.value })}
                  className="bg-background/50"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Delay (Minutes)</Label>
                <Input
                  type="number"
                  min={1}
                  value={formData.retry_delay_minutes}
                  onChange={(e) => setFormData({ ...formData, retry_delay_minutes: e.target.value })}
                  className="bg-background/50"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Schedule Type</Label>
              <Select
                value={formData.retry_schedule_type}
                onValueChange={(val) => setFormData({ ...formData, retry_schedule_type: val })}
              >
                <SelectTrigger className="bg-background/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="immediate">Immediate (Based on delay)</SelectItem>
                  <SelectItem value="next_day">Next Day (24h later)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        );
      case "reschedule":
        return (
          <div className="space-y-6 py-4">
            <div className="flex items-center justify-between p-4 rounded-xl bg-primary/5 border border-primary/10">
              <div className="space-y-1">
                <Label className="text-sm font-bold">Allow In-Call Rescheduling</Label>
                <p className="text-xs text-muted-foreground">
                  Enables the AI agent to reschedule follow-ups during the call when requested by the customer.
                </p>
              </div>
              <Switch
                checked={formData.reschedule_enabled}
                onCheckedChange={(checked) => setFormData({ ...formData, reschedule_enabled: checked })}
              />
            </div>
            <div className="flex gap-3 p-3 rounded-lg bg-amber-500/5 border border-amber-500/10 text-amber-500 text-xs leading-relaxed">
              <AlertCircle className="h-4 w-4 shrink-0" />
              This requires the agent to have the "reschedule_call" tool enabled in its system prompt configuration.
            </div>
          </div>
        );
      case "time":
        return (
          <div className="space-y-6 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Start Time</Label>
                <Input
                  type="time"
                  value={formData.daily_start_time}
                  onChange={(e) => setFormData({ ...formData, daily_start_time: e.target.value })}
                  className="bg-background/50"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Stop Time</Label>
                <Input
                  type="time"
                  value={formData.daily_stop_time}
                  onChange={(e) => setFormData({ ...formData, daily_stop_time: e.target.value })}
                  className="bg-background/50"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Timezone</Label>
              <Select
                value={formData.timezone}
                onValueChange={(val) => setFormData({ ...formData, timezone: val })}
              >
                <SelectTrigger className="bg-background/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UTC">UTC (Universal Coordinated Time)</SelectItem>
                  <SelectItem value="Asia/Kolkata">IST (India Standard Time)</SelectItem>
                  <SelectItem value="America/New_York">EST (Eastern Standard Time)</SelectItem>
                  <SelectItem value="Europe/London">GMT (Greenwich Mean Time)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-[11px] text-muted-foreground bg-muted/20 p-2 rounded border border-border/50">
              Calls will only be dispatched during this local time window. Leads added outside this window will be queued until the next window starts.
            </p>
          </div>
        );
      case "concurrency":
        return (
          <div className="space-y-6 py-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Concurrent Call Limit</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={formData.concurrency_limit}
                onChange={(e) => setFormData({ ...formData, concurrency_limit: e.target.value })}
                className="bg-background/50 text-lg font-bold h-12"
              />
              <p className="text-xs text-muted-foreground">
                The maximum number of simultaneous active calls for this campaign. Higher limits require more telephony capacity.
              </p>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const getTitle = () => {
    switch (type) {
      case "retry": return "Auto Retry Settings";
      case "reschedule": return "Reschedule Settings";
      case "time": return "Daily Time Controls";
      case "concurrency": return "Edit Concurrency Limit";
      default: return "Settings";
    }
  };

  const getDescription = () => {
    switch (type) {
      case "retry": return "Configure how the system handles failed or unanswered calls.";
      case "reschedule": return "Manage how AI agents handle customer requests to be called back later.";
      case "time": return "Set the operating hours for this campaign.";
      case "concurrency": return "Adjust the maximum number of simultaneous calls.";
      default: return "Update campaign configuration.";
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-card/95 backdrop-blur-xl border-border/50 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">{getTitle()}</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {getDescription()}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          {renderContent()}

          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              className="font-bold border-border/50"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold min-w-[100px]"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
