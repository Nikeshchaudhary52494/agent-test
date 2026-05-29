"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Phone, RefreshCw, Smartphone } from "lucide-react";

const COUNTRY_CODES = [
  { code: "+91", country: "India", flag: "🇮🇳" },
  { code: "+1", country: "USA/Canada", flag: "🇺🇸" },
  { code: "+44", country: "UK", flag: "🇬🇧" },
  { code: "+971", country: "UAE", flag: "🇦🇪" },
  { code: "+61", country: "Australia", flag: "🇦🇺" },
  { code: "+65", country: "Singapore", flag: "🇸🇬" },
  { code: "+49", country: "Germany", flag: "🇩🇪" },
  { code: "+33", country: "France", flag: "🇫🇷" },
  { code: "+81", country: "Japan", flag: "🇯🇵" },
  { code: "+86", country: "China", flag: "🇨🇳" },
  { code: "+34", country: "Spain", flag: "🇪🇸" },
  { code: "+39", country: "Italy", flag: "🇮🇹" },
  { code: "+7", country: "Russia", flag: "🇷🇺" },
  { code: "+55", country: "Brazil", flag: "🇧🇷" },
  { code: "+52", country: "Mexico", flag: "🇲🇽" },
  { code: "+27", country: "South Africa", flag: "🇿🇦" },
  { code: "+82", country: "South Korea", flag: "🇰🇷" },
  { code: "+966", country: "Saudi Arabia", flag: "🇸🇦" },
  { code: "+90", country: "Turkey", flag: "🇹🇷" },
  { code: "+62", country: "Indonesia", flag: "🇮🇩" },
];

export default function TelephonyView({ 
  agentId,
  noBalance,
  reason
}: { 
  agentId: string;
  noBalance?: boolean;
  reason?: string;
}) {
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isCalling, setIsCalling] = useState(false);

  const handleCall = async () => {
    if (!phoneNumber) {
      toast.error("Please enter a valid phone number");
      return;
    }
    
    // Clean the phone number (remove spaces, dashes, etc.)
    const cleanNumber = phoneNumber.replace(/[^0-9]/g, "");
    const fullNumber = `${countryCode}${cleanNumber}`;

    try {
      setIsCalling(true);
      const res = await fetch(`/api/voice-agents/${agentId}/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: fullNumber }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(payload.error || "Outbound call request failed.");
      toast.success("Call initiated! Your phone should ring shortly.");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to initiate call");
    } finally {
      setIsCalling(false);
    }
  };

  return (
    <div className="w-full">
      <Card className="border-border/40 shadow-sm overflow-hidden bg-white/50 backdrop-blur-xl">
        <CardHeader className="py-3 px-6 bg-slate-50/50 border-b border-border/40 flex flex-row items-center gap-2.5">
          <div className="p-1.5 rounded-md bg-white border border-border/40 shadow-sm">
            <Smartphone className="w-3.5 h-3.5 text-cyan-500" />
          </div>
          <CardTitle className="text-sm font-bold tracking-tight">
            Outbound Call Simulator
          </CardTitle>
        </CardHeader>
        <CardContent className="p-8 space-y-8">
          <p className="text-[13px] text-muted-foreground/80 leading-relaxed max-w-2xl">
            Enter your phone number to receive a live outbound call from this agent.
            This allows you to test natural conversation, latency, and agent
            behavior over a real cellular network.
          </p>

          <div className="space-y-3.5">
            <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-widest">
              Receiver Phone Number
            </label>
            <div className="flex items-stretch gap-0 max-w-md group isolate">
              <div className="w-[110px] shrink-0">
                <Select value={countryCode} onValueChange={setCountryCode}>
                  <SelectTrigger className="h-[48px] !h-[48px] rounded-l-xl rounded-r-none border-r-0 bg-transparent border-border/40 focus:ring-0 focus:ring-offset-0 transition-all px-3">
                    <SelectValue>
                      <div className="flex items-center gap-2">
                        <span>{COUNTRY_CODES.find(c => c.code === countryCode)?.flag}</span>
                        <span className="font-semibold text-xs">{countryCode}</span>
                      </div>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {COUNTRY_CODES.map((c) => (
                      <SelectItem key={`${c.country}-${c.code}`} value={c.code} className="text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{c.flag}</span>
                          <span className="font-bold">{c.code}</span>
                          <span className="text-muted-foreground ml-1">{c.country}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Input
                placeholder="98765 43210"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="flex-1 h-[48px] !h-[48px] rounded-r-xl rounded-l-none border-border/40 bg-transparent focus-visible:ring-1 focus-visible:ring-cyan-500/30 focus-visible:border-cyan-500/50 transition-all text-sm placeholder:text-muted-foreground/30 font-medium"
                type="tel"
              />
            </div>
            <p className="text-[10px] text-muted-foreground/60 italic font-medium">
              Example: {countryCode} 98765 43210
            </p>
          </div>

          <div className="pt-2">
            {noBalance && (
              <p className="text-[10px] text-amber-600 mb-4 bg-amber-500/5 border border-amber-500/10 rounded-lg px-4 py-2 font-semibold">
                {reason ?? "Insufficient balance"}
              </p>
            )}
            <Button
              onClick={handleCall}
              disabled={isCalling || noBalance}
              className="h-12 px-8 rounded-xl bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black shadow-lg shadow-black/10 transition-all active:scale-95 flex items-center gap-3 font-bold text-xs"
            >
              {isCalling ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Phone className="w-4 h-4" />
              )}
              {isCalling ? "Initiating..." : "Call My Phone"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
