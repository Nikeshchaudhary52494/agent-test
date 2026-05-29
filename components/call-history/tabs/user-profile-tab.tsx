import { User, Mail, Phone, MapPin, BadgeDollarSign, Building2, Ruler, MessageSquare, ArrowRight, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface UserProfileTabProps {
  data?: Record<string, any>;
  leadName: string;
  leadPhone: string;
  agentId?: string;
  hasAdvancedExtraction?: boolean;
  activityId?: string;
  transcript?: string;
}

export function UserProfileTab({ 
  data: initialData = {}, 
  leadName, 
  leadPhone,
  agentId,
  hasAdvancedExtraction = true,
  activityId,
  transcript
}: UserProfileTabProps) {
  const [data, setData] = useState(initialData);
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onExtract = async () => {
    if (!activityId || !transcript) return;
    setIsExtracting(true);
    setError(null);
    try {
      const res = await fetch("/api/call-history/extract-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activity_id: activityId, transcript }),
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Extraction failed");
      }
      const result = await res.json();
      if (result.extractedFields) {
        setData(result.extractedFields);
      }
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setIsExtracting(false);
    }
  };
  // Exclude agent performance fields
  const performanceFields = ["agent_tone", "script_adherence", "cross_sell", "faq_accuracy"];
  
  const profileFields = Object.entries(data).filter(([key]) => !performanceFields.includes(key));

  const getIcon = (key: string) => {
    const k = key.toLowerCase();
    if (k.includes("name")) return <User className="h-4 w-4" />;
    if (k.includes("email")) return <Mail className="h-4 w-4" />;
    if (k.includes("phone") || k.includes("call")) return <Phone className="h-4 w-4" />;
    if (k.includes("location") || k.includes("address")) return <MapPin className="h-4 w-4" />;
    if (k.includes("budget") || k.includes("price")) return <BadgeDollarSign className="h-4 w-4" />;
    if (k.includes("property") || k.includes("project") || k.includes("villa") || k.includes("apartment")) return <Building2 className="h-4 w-4" />;
    if (k.includes("size") || k.includes("area")) return <Ruler className="h-4 w-4" />;
    return <MessageSquare className="h-4 w-4" />;
  };

  const hasData = profileFields.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="h-12 w-12 rounded-full border border-[#1DAFC6]/20 bg-[#1DAFC6]/10 flex items-center justify-center">
          <User className="h-6 w-6 text-[#1DAFC6]" />
        </div>
        <div>
          <h3 className="text-sm font-semibold tracking-tight">{data.user_name || leadName}</h3>
          <p className="text-xs text-muted-foreground">{leadPhone}</p>
        </div>
      </div>

      {!hasAdvancedExtraction ? (
        <div className="py-12 px-6 text-center border border-dashed border-border/40 rounded-[24px] bg-muted/5 space-y-4">
          <div className="space-y-2">
            <p className="text-[12px] text-muted-foreground uppercase tracking-widest font-bold">Advanced Extraction is OFF</p>
            <p className="text-sm text-muted-foreground/60 max-w-[240px] mx-auto">
              Enable data extraction in agent settings to automatically capture specific information from transcripts.
            </p>
          </div>
          <Link 
            href={`/voice-agents/${agentId}?tab=data-extraction`}
            className="inline-flex items-center gap-2 text-[#1DAFC6] text-xs font-bold hover:underline"
          >
            Turn on Advanced Extraction <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      ) : !hasData ? (
        <div className="py-16 text-center border border-dashed border-border/40 rounded-[24px] bg-muted/5 space-y-4">
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Analysis Pending</p>
            <p className="text-[11px] text-muted-foreground/50 mt-1">Profile data will appear once the extraction is complete.</p>
          </div>
          {transcript && (
            <div className="pt-2">
              <Button size="sm" variant="secondary" onClick={onExtract} disabled={isExtracting}>
                {isExtracting ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Extracting...</>
                ) : (
                  <><Sparkles className="mr-2 h-4 w-4 text-blue-500" /> Extract Profile Data</>
                )}
              </Button>
              {error && <p className="text-red-500 text-[10px] mt-2">{error}</p>}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {profileFields.map(([key, value]) => (
            <div key={key} className="p-3 rounded-xl border border-border/40 bg-card/30 space-y-1.5 transition-colors hover:border-[#1DAFC6]/30">
              <div className="flex items-center gap-2 text-muted-foreground/70">
                <div className="p-1 rounded bg-[#1DAFC6]/5 text-[#1DAFC6]">
                  {getIcon(key)}
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest">
                  {key.replace(/_/g, " ")}
                </span>
              </div>
              <p className="text-xs font-medium text-foreground/90 pl-7">
                {typeof value === "string" ? value || "—" : JSON.stringify(value)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
