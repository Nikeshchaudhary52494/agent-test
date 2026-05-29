"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  ShieldCheck, 
  RefreshCw, 
  Eye, 
  EyeOff, 
  ExternalLink, 
  AlertTriangle,
  Copy,
  Check,
  Plus,
  Trash2,
  Settings2,
  FlaskConical,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

type CrmWebhookConfigDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isActive: boolean;
  config?: any;
  onSave: () => Promise<void>;
};

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success(`${label || "Text"} copied to clipboard`);
  };
  return (
    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={copy}>
      {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
    </Button>
  );
}

export function CrmWebhookConfigDialog({
  open,
  onOpenChange,
  isActive,
  config,
  onSave,
}: CrmWebhookConfigDialogProps) {
  // Normalize config to array
  const webhooks = config?.webhooks || (config?.webhook_url ? [{
    id: 'legacy',
    name: 'Default Webhook',
    url: config.webhook_url,
    enabled_at: config.enabled_at
  }] : []);

  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookName, setWebhookName] = useState("");
  
  const [isSaving, setIsSaving] = useState(false);
  const [isRegeneratingId, setIsRegeneratingId] = useState<string | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [showRegenerateConfirm, setShowRegenerateConfirm] = useState<string | null>(null);

  const [isTestingId, setIsTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    id: string;
    success: boolean;
    response_status: number | null;
    response_body: string;
  } | null>(null);

  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [secretVisible, setSecretVisible] = useState(false);

  const resetForm = () => {
    setWebhookUrl("");
    setWebhookName("");
    setEditingId(null);
    setIsAdding(false);
    setNewSecret(null);
    setSecretVisible(false);
  };

  async function handleSave() {
    if (!webhookUrl.startsWith("https://")) {
      toast.error("Webhook URL must use HTTPS.");
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/integrations/crm-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          url: webhookUrl, 
          name: webhookName,
          id: editingId 
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      
      if (data.signing_secret) {
        setNewSecret(data.signing_secret);
        setSecretVisible(true);
      } else {
        setIsAdding(false);
        setEditingId(null);
      }
      
      toast.success(editingId ? "Webhook updated" : "Webhook added");
      await onSave();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setIsDeletingId(id);
    try {
      const res = await fetch(`/api/integrations/crm-webhook?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast.success("Webhook removed");
      await onSave();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsDeletingId(null);
    }
  }

  async function handleRegenerate(id: string) {
    setIsRegeneratingId(id);
    setShowRegenerateConfirm(null);
    try {
      const res = await fetch(`/api/integrations/crm-webhook?id=${id}`, { method: "PATCH" });
      const data = await res.json();
      if (!res.ok) throw new Error("Regenerate failed");
      setNewSecret(data.signing_secret);
      setSecretVisible(true);
      toast.success("New secret generated");
      await onSave();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsRegeneratingId(null);
    }
  }

  async function handleTest(id: string) {
    setIsTestingId(id);
    setTestResult(null);
    try {
      const res = await fetch(`/api/integrations/crm-webhook/test`, { 
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      setTestResult({
        id,
        success: data.success,
        response_status: data.response_status,
        response_body: data.response_body
      });
    } catch (err: any) {
      toast.error("Test request failed");
    } finally {
      setIsTestingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if(!v) resetForm(); }}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            CRM Webhook Integration
            {isActive && webhooks.length > 0 && (
              <Badge variant="outline" className="border-emerald-400/30 text-emerald-400 bg-emerald-400/10 px-1.5 py-0">
                Active
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            Push call data and AI insights to multiple external systems in real time.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 pt-2">
          {newSecret ? (
            /* ── SECRET REVEAL ── */
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/5 p-4 space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-emerald-400">Signing Secret Generated</p>
                  <p className="text-xs text-emerald-400/80 leading-relaxed">
                    Copy this secret now. It is used to sign all outgoing payloads. It will <strong>never</strong> be shown again.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-[10px] uppercase tracking-wider text-muted-foreground/70 font-bold">New Signing Secret</Label>
                <div className="flex items-center gap-2 rounded-lg border border-emerald-400/20 bg-black/20 px-3 py-3">
                  <code className={cn("text-xs flex-1 break-all font-mono leading-relaxed text-foreground", !secretVisible && "blur-md select-none")}>
                    {newSecret}
                  </code>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 shrink-0 text-muted-foreground hover:text-foreground"
                      onClick={() => setSecretVisible(v => !v)}
                    >
                      {secretVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                    <CopyButton text={newSecret} label="Secret" />
                  </div>
                </div>
              </div>

              <Button 
                className="w-full bg-emerald-500 text-white hover:bg-emerald-600 shadow-sm font-medium" 
                onClick={() => { setNewSecret(null); setIsAdding(false); setEditingId(null); }}
              >
                I've Saved the Secret
              </Button>
            </div>
          ) : isAdding ? (
            /* ── ADD/EDIT FORM ── */
            <div className="space-y-4 animate-in slide-in-from-right-2 fade-in duration-200">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground/80">
                  {editingId ? "Update Webhook" : "Add New Webhook"}
                </h4>
                <Button variant="ghost" size="sm" onClick={resetForm} className="h-7 text-xs">Cancel</Button>
              </div>

              <div className="space-y-4 p-4 rounded-xl border border-border/50 bg-muted/10">
                <div className="space-y-2">
                  <Label htmlFor="webhook-name" className="text-xs font-semibold">Internal Name</Label>
                  <Input
                    id="webhook-name"
                    placeholder="e.g. Production HubSpot"
                    value={webhookName}
                    onChange={e => setWebhookName(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="webhook-url" className="text-xs font-semibold">Target URL (HTTPS)</Label>
                  <Input
                    id="webhook-url"
                    type="url"
                    placeholder="https://your-crm.com/webhooks/thinkly"
                    value={webhookUrl}
                    onChange={e => setWebhookUrl(e.target.value)}
                    className="h-9 font-mono text-xs"
                  />
                </div>

                <Button
                  className="w-full gap-2 bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black shadow-md"
                  onClick={handleSave}
                  disabled={isSaving || !webhookUrl}
                >
                  {isSaving ? "Saving..." : editingId ? "Update URL" : "Activate & Generate Secret"}
                </Button>
              </div>
            </div>
          ) : (
            /* ── WEBHOOK LIST ── */
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-widest text-muted-foreground/80">Configured Endpoints</h4>
                <Button 
                  size="sm" 
                  className="h-8 gap-1.5 px-3 bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20"
                  onClick={() => setIsAdding(true)}
                >
                  <Plus className="h-4 w-4" />
                  Add Webhook
                </Button>
              </div>

              {webhooks.length === 0 ? (
                <div className="text-center py-10 rounded-xl border border-dashed border-border/50 bg-muted/5">
                  <p className="text-sm text-muted-foreground">No webhooks configured yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {webhooks.map((webhook: any) => (
                    <div key={webhook.id} className="group rounded-xl border border-border/50 bg-card/40 p-4 transition-all hover:border-primary/20">
                      <div className="flex items-start justify-between mb-3">
                        <div className="space-y-1 min-w-0">
                          <h5 className="font-bold text-sm truncate pr-2">{webhook.name}</h5>
                          <div className="flex items-center gap-2">
                            <code className="text-[10px] font-mono text-muted-foreground truncate max-w-[240px]">
                              {webhook.url}
                            </code>
                            <CopyButton text={webhook.url} label="URL" />
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                            setEditingId(webhook.id);
                            setWebhookUrl(webhook.url);
                            setWebhookName(webhook.name);
                            setIsAdding(true);
                          }}>
                            <Settings2 className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                            disabled={isDeletingId === webhook.id}
                            onClick={() => handleDelete(webhook.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-border/40">
                        <div className="flex items-center gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 text-[10px] gap-1 px-2"
                            onClick={() => handleTest(webhook.id)}
                            disabled={isTestingId === webhook.id}
                          >
                            <FlaskConical className="h-3 w-3" />
                            {isTestingId === webhook.id ? "Testing..." : "Send Test"}
                          </Button>
                          
                          {showRegenerateConfirm === webhook.id ? (
                            <div className="flex items-center gap-1 animate-in fade-in slide-in-from-left-2">
                              <span className="text-[10px] text-amber-500 font-medium">Are you sure?</span>
                              <Button variant="ghost" size="sm" className="h-7 px-2 text-[10px]" onClick={() => setShowRegenerateConfirm(null)}>No</Button>
                              <Button 
                                variant="destructive" 
                                size="sm" 
                                className="h-7 px-2 text-[10px]" 
                                onClick={() => handleRegenerate(webhook.id)}
                                disabled={isRegeneratingId === webhook.id}
                              >
                                Yes
                              </Button>
                            </div>
                          ) : (
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-7 text-[10px] gap-1 px-2 text-muted-foreground hover:text-foreground"
                              onClick={() => setShowRegenerateConfirm(webhook.id)}
                            >
                              <RefreshCw className={cn("h-3 w-3", isRegeneratingId === webhook.id && "animate-spin")} />
                              Regenerate Secret
                            </Button>
                          )}
                        </div>

                        {webhook.enabled_at && (
                          <span className="text-[10px] text-muted-foreground/60 italic">
                            Added {new Date(webhook.enabled_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>

                      {testResult && testResult.id === webhook.id && (
                        <div className={cn(
                          "mt-3 rounded-lg border p-2.5 space-y-1 text-[11px] animate-in slide-in-from-top-2",
                          testResult.success ? "border-emerald-500/20 bg-emerald-500/5" : "border-red-500/20 bg-red-500/5"
                        )}>
                          <div className="flex items-center gap-1.5 font-medium">
                            {testResult.success ? <CheckCircle2 className="h-3 w-3 text-emerald-500" /> : <XCircle className="h-3 w-3 text-red-500" />}
                            <span className={testResult.success ? "text-emerald-500" : "text-red-500"}>
                              {testResult.success ? "Success" : "Failed"} — HTTP {testResult.response_status ?? "no response"}
                            </span>
                          </div>
                          {testResult.response_body && (
                            <code className="block text-muted-foreground font-mono text-[9px] truncate">
                              {testResult.response_body.slice(0, 100)}
                            </code>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!newSecret && !isAdding && (
            <div className="rounded-xl border border-border/50 bg-muted/20 p-4 space-y-3">
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="h-4 w-4 text-muted-foreground/70" />
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Verification Guidelines</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-[10px]">
                <div className="space-y-1">
                  <p className="font-bold text-foreground/70">Headers Sent</p>
                  <ul className="text-muted-foreground space-y-0.5 list-disc list-inside">
                    <li>X-Thinkly-Event</li>
                    <li>X-Thinkly-Signature</li>
                    <li>X-Idempotency-Key</li>
                  </ul>
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-foreground/70">Verification</p>
                  <p className="text-muted-foreground leading-relaxed">
                    Verify signatures using HMAC-SHA256 with the secret provided.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
