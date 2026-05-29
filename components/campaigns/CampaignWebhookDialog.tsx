import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Copy, Eye, EyeOff, Info } from "lucide-react";
import { toast } from "sonner";

interface CampaignWebhookDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  campaign: any;
}

export function CampaignWebhookDialog({
  isOpen,
  onOpenChange,
  campaign,
}: CampaignWebhookDialogProps) {
  const [showSecret, setShowSecret] = useState(false);
  const [origin, setOrigin] = useState("https://platform.thinklylabs.com");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl bg-card/95 backdrop-blur-xl border-border/50 text-foreground shadow-2xl rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold tracking-tight">
            API Upload Integration
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Use this endpoint to programmatically push leads into this campaign from your own system.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                Endpoint URL
              </Label>
              <div className="flex items-center gap-2 group">
                <code className="bg-muted/50 px-3 py-2 rounded-xl border border-border/50 text-foreground text-xs flex-1 truncate font-mono">
                  {origin}/api/webhooks/leads
                </code>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-xl hover:bg-primary/10"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `${origin}/api/webhooks/leads`,
                    );
                    toast.success("Endpoint copied");
                  }}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                Authorization Token
              </Label>
              <div className="flex items-center gap-2 group">
                <code className="bg-muted/50 px-3 py-2 rounded-xl border border-border/50 text-foreground text-xs flex-1 truncate font-mono">
                  {showSecret
                    ? campaign.accounts?.webhook_secret || "Not Set"
                    : "••••••••••••••••••••••••••••••••"}
                </code>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-xl"
                    onClick={() => setShowSecret(!showSecret)}
                  >
                    {showSecret ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-xl"
                    onClick={() => {
                      if (campaign.accounts?.webhook_secret) {
                        navigator.clipboard.writeText(
                          campaign.accounts.webhook_secret,
                        );
                        toast.success("API Key copied");
                      }
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div className="relative group">
            <pre className="bg-black/80 p-5 rounded-2xl border border-white/5 overflow-x-auto text-[13px] font-mono text-emerald-400 whitespace-pre-wrap leading-relaxed shadow-inner">
              {`curl -X POST "${origin}/api/webhooks/leads" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${showSecret ? campaign.accounts?.webhook_secret || "YOUR_SECRET_TOKEN" : "••••••••••••••••"} " \\
  -d '{
    "campaign_id": "${campaign.id}",
    "leads": [
      {
        "phone_number": "+919105XXXXXX",
        "customer_name": "John Doe"
      }
    ]
  }'`}
            </pre>
            <Button
              size="sm"
              variant="secondary"
              className="absolute top-4 right-4 gap-2 bg-white/10 hover:bg-white/20 border-white/5 text-white rounded-xl backdrop-blur-sm"
              onClick={() => {
                const curl = `curl -X POST "${origin}/api/webhooks/leads" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${campaign.accounts?.webhook_secret || "YOUR_SECRET_TOKEN"}" \\
  -d '{
    "campaign_id": "${campaign.id}",
    "leads": [
      {
        "phone_number": "+919105XXXXXX",
        "customer_name": "John Doe"
      }
    ]
  }'`;
                navigator.clipboard.writeText(curl);
                toast.success("cURL command copied");
              }}
            >
              <Copy className="h-3.5 w-3.5" />
              Copy cURL
            </Button>
          </div>

          <div className="bg-primary/5 border border-primary/10 rounded-2xl p-4 flex gap-4">
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <Info className="h-5 w-5 text-primary" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-foreground">Pro Tip</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                You can send any custom data in the JSON body. If the keys
                match your Agent Variables (like{" "}
                <code className="bg-muted px-1 rounded">location</code>), the
                AI will automatically use them during the call.
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
