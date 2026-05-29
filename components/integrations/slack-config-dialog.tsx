"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

export function SlackConfigDialog({
  open,
  onOpenChange,
  initialConfig,
  onSave
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialConfig: any;
  onSave: () => void;
}) {
  const [channels, setChannels] = useState<{id: string, name: string}[]>([]);
  const [isLoadingChannels, setIsLoadingChannels] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<string>(initialConfig?.channel_id || "");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedChannel(initialConfig?.channel_id || "");
      fetchChannels();
    }
  }, [open, initialConfig]);

  const fetchChannels = async () => {
    setIsLoadingChannels(true);
    try {
      const res = await fetch("/api/integrations/slack/channels");
      const data = await res.json();
      if (data.channels) {
        setChannels(data.channels);
      }
    } catch (err) {
      console.error("Failed to fetch channels", err);
    } finally {
      setIsLoadingChannels(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/integrations/connections/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "slack",
          config: { channel_id: selectedChannel }
        })
      });

      if (!res.ok) throw new Error("Failed to save");
      
      toast.success("Slack configuration saved successfully!");
      onSave();
      onOpenChange(false);
    } catch (err) {
      toast.error("Failed to save configuration");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Configure Slack Alerts</DialogTitle>
          <DialogDescription>
            Select the Slack channel where you want Thinkly to send credit and system alerts.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="channel" className="text-right">
              Channel
            </Label>
            <div className="col-span-3">
              {isLoadingChannels ? (
                <div className="flex items-center space-x-2 text-sm text-muted-foreground p-2 border rounded-md">
                  <span className="w-4 h-4 animate-spin border-2 border-primary border-t-transparent rounded-full" />
                  <span>Loading channels...</span>
                </div>
              ) : channels.length > 0 ? (
                <select
                  id="channel"
                  value={selectedChannel}
                  onChange={(e) => setSelectedChannel(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select a channel...</option>
                  {channels.map(c => (
                    <option key={c.id} value={c.id}>#{c.name}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  id="channel"
                  value={selectedChannel}
                  onChange={(e) => setSelectedChannel(e.target.value)}
                  placeholder="e.g. C12345678"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                />
              )}
              {channels.length === 0 && !isLoadingChannels && (
                <p className="text-[10px] text-muted-foreground mt-1">
                  Could not load channels automatically. Please enter a Slack Channel ID.
                </p>
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={isSaving || !selectedChannel}>
            {isSaving ? "Saving..." : "Save Config"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
