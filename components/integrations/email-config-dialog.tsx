"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { X } from "lucide-react";

export function EmailConfigDialog({
  open,
  onOpenChange,
  initialConfig,
  onSave,
  provider,
  defaultEmail
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialConfig: any;
  onSave: () => void;
  provider: string;
  defaultEmail?: string;
}) {
  const [emails, setEmails] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // OTP Verification States
  const [verifyingEmail, setVerifyingEmail] = useState<string | null>(null);
  const [otpValue, setOtpValue] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);

  useEffect(() => {
    if (open) {
      const initial = initialConfig?.email || defaultEmail || "";
      if (initial) {
        const parsed = initial.split(',').map((e: string) => e.trim()).filter(Boolean);
        setEmails(parsed);
      } else {
        setEmails([]);
      }
      setInputValue("");
      setError(null);
      setVerifyingEmail(null);
      setOtpValue("");
    }
  }, [open, initialConfig, defaultEmail]);

  const validateEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const sendOtp = async (email: string) => {
    setIsSendingOtp(true);
    setError(null);
    try {
      const res = await fetch("/api/verification/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to send OTP");
      }
      setVerifyingEmail(email);
      setOtpValue("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSendingOtp(false);
    }
  };

  const verifyOtp = async () => {
    if (!verifyingEmail || otpValue.length !== 6) return;
    
    setIsVerifying(true);
    setError(null);
    try {
      const res = await fetch("/api/verification/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: verifyingEmail, otp: otpValue })
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Invalid verification code");
      }
      
      // Success: Add email to list
      setEmails((prev) => [...prev, verifyingEmail]);
      setVerifyingEmail(null);
      setOtpValue("");
      setInputValue("");
      toast.success("Email verified and added!");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsVerifying(false);
    }
  };

  const processInput = (val: string) => {
    const trimmed = val.trim().replace(/,/g, '');
    if (!trimmed) {
      setError(null);
      return;
    }
    if (!validateEmail(trimmed)) {
      setError(`Invalid email address: ${trimmed}`);
      return;
    }
    if (emails.includes(trimmed)) {
      setInputValue("");
      setError(null);
      return;
    }
    
    // Trigger OTP flow instead of adding directly
    sendOtp(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (["Enter", "Tab", ","].includes(e.key)) {
      e.preventDefault();
      processInput(inputValue);
    } else if (e.key === "Backspace" && !inputValue && emails.length > 0) {
      e.preventDefault();
      const newEmails = [...emails];
      newEmails.pop();
      setEmails(newEmails);
      setError(null);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const paste = e.clipboardData.getData("text");
    const extracted = paste.split(/[\s,]+/);
    
    // For simplicity, we only process the first valid email from paste for verification
    for (const item of extracted) {
      const clean = item.trim();
      if (validateEmail(clean) && !emails.includes(clean)) {
        setInputValue(clean);
        sendOtp(clean);
        break;
      }
    }
  };

  const removeEmail = (emailToRemove: string) => {
    setEmails(emails.filter((e) => e !== emailToRemove));
    setError(null);
  };

  const handleSave = async () => {
    if (emails.length === 0) {
      toast.error("Please provide at least one verified email address.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/integrations/connections/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          config: { email: emails.join(", ") }
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save");
      }

      toast.success(`Email configuration saved!`);
      onSave();
      onOpenChange(false);
    } catch (err: any) {
      toast.error("Failed to save configuration", { description: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Configure Email Alerts</DialogTitle>
          <DialogDescription>
            {verifyingEmail 
              ? `Verification code sent to ${verifyingEmail}.`
              : "Specify the email address(es) where you want to receive Thinkly alerts. Each email requires OTP verification."
            }
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          {!verifyingEmail ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-semibold">
                  Recipient Emails
                </Label>
                <div 
                  className={`flex flex-wrap gap-2 rounded-xl border bg-background/50 backdrop-blur-sm px-3 py-2.5 text-sm focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary w-full transition-all duration-200
                    ${error ? 'border-destructive ring-destructive/20' : 'border-input shadow-sm'}`}
                >
                  {emails.map((email) => (
                    <span key={email} className="inline-flex items-center gap-1.5 rounded-lg bg-primary/5 px-2.5 py-1 text-[13px] font-medium text-primary border border-primary/10 animate-in zoom-in-95">
                      {email}
                      <button
                        type="button"
                        onClick={() => removeEmail(email)}
                        className="ml-0.5 rounded-md outline-none hover:bg-primary/10 transition-colors p-0.5"
                        aria-label={`Remove ${email}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    id="email"
                    value={inputValue}
                    onChange={(e) => {
                      setInputValue(e.target.value);
                      if (error) setError(null);
                    }}
                    onKeyDown={handleKeyDown}
                    onPaste={handlePaste}
                    disabled={isSendingOtp}
                    placeholder={emails.length === 0 ? "e.g. hello@thinklylabs.com" : "Add another..."}
                    className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground min-w-[140px] py-0.5"
                  />
                </div>
                {error && <p className="text-[12px] text-destructive font-medium ml-1">{error}</p>}
              </div>
              
              <div className="flex items-center justify-between group">
                <p className="text-[12px] text-muted-foreground transition-opacity group-hover:opacity-100 opacity-70">
                  {isSendingOtp ? "Sending code..." : "Press Enter or click Verify to send code."}
                </p>
                <Button 
                  type="button"
                  size="sm" 
                  variant={inputValue.trim() && validateEmail(inputValue.trim()) ? "default" : "secondary"}
                  className="h-9 px-4 rounded-lg transition-all active:scale-95"
                  onClick={() => processInput(inputValue)}
                  disabled={isSendingOtp || !inputValue.trim() || !validateEmail(inputValue.trim()) || emails.includes(inputValue.trim())}
                >
                  Verify Email
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-8 py-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="flex flex-col items-center text-center space-y-2">
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                  <div className="h-6 w-6 text-primary animate-pulse">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 2 10 5v10l-10 5-10-5V7Z"/><path d="m7 11 2 2 5-5"/></svg>
                  </div>
                </div>
                <h3 className="text-lg font-bold">Check your inbox</h3>
                <p className="text-sm text-muted-foreground max-w-[280px]">
                  We sent a 6-digit code to <span className="font-semibold text-foreground">{verifyingEmail}</span>
                </p>
              </div>

              <div className="space-y-6">
                <div className="flex justify-center gap-2 sm:gap-3">
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <input
                      key={index}
                      type="text"
                      maxLength={1}
                      id={`otp-${index}`}
                      value={otpValue[index] || ""}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "");
                        if (!val) return;
                        
                        const newOtp = otpValue.split("");
                        newOtp[index] = val;
                        const finalOtp = newOtp.join("").slice(0, 6);
                        setOtpValue(finalOtp);
                        
                        if (index < 5) {
                          document.getElementById(`otp-${index + 1}`)?.focus();
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Backspace" && !otpValue[index] && index > 0) {
                          document.getElementById(`otp-${index - 1}`)?.focus();
                        }
                      }}
                      className={`h-12 w-10 sm:h-14 sm:w-12 text-center text-xl font-bold rounded-xl border bg-background shadow-sm transition-all duration-200 focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none
                        ${error ? 'border-destructive text-destructive' : 'border-input hover:border-primary/50'}`}
                      autoFocus={index === 0}
                    />
                  ))}
                </div>
                
                {error && <p className="text-center text-sm text-destructive font-medium animate-in shake duration-300">{error}</p>}
                
                <div className="flex flex-col items-center gap-4">
                  <Button 
                    className="w-full h-11 rounded-xl font-semibold shadow-lg shadow-primary/20 active:scale-95 transition-all"
                    onClick={verifyOtp} 
                    disabled={otpValue.length !== 6 || isVerifying}
                  >
                    {isVerifying ? (
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></span>
                        Verifying...
                      </span>
                    ) : "Verify & Add Email"}
                  </Button>
                  
                  <div className="flex items-center gap-1.5 text-sm">
                    <span className="text-muted-foreground">Didn&apos;t get a code?</span>
                    <button 
                      type="button"
                      onClick={() => sendOtp(verifyingEmail)}
                      disabled={isSendingOtp}
                      className="text-primary font-semibold hover:underline disabled:opacity-50 transition-all"
                    >
                      Resend
                    </button>
                  </div>
                  
                  <button 
                    type="button"
                    onClick={() => {
                      setVerifyingEmail(null);
                      setOtpValue("");
                      setError(null);
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground underline transition-colors"
                  >
                    Use a different email
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {!verifyingEmail && (
          <DialogFooter className="gap-2 sm:gap-0 sm:justify-between items-center border-t pt-4">
            <span className="text-xs text-muted-foreground hidden sm:inline-block">
              {emails.length} recipient{emails.length !== 1 ? 's' : ''} added
            </span>
            <div className="flex gap-2 w-full sm:w-auto">
              <Button variant="ghost" onClick={() => onOpenChange(false)} className="flex-1 sm:flex-initial">Cancel</Button>
              <Button 
                onClick={handleSave} 
                disabled={isSaving || emails.length === 0}
                className="flex-1 sm:flex-initial min-w-[120px] rounded-xl"
              >
                {isSaving ? "Saving..." : "Save Config"}
              </Button>
            </div>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
