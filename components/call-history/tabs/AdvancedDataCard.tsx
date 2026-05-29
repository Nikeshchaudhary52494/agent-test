import { Badge } from "@/components/ui/badge";
import { Building2, ShoppingBag, Radio, Users, Target, Activity, FileText, ChevronRight } from "lucide-react";

interface AdvancedDataCardProps {
  data: Record<string, any>;
}

// Generic recursive renderer for nested objects
function GenericDataRenderer({ data, depth = 0 }: { data: any, depth?: number }) {
  if (data === null || data === undefined) return <span className="text-muted-foreground italic">None</span>;
  
  if (typeof data !== "object") {
    return <span className="font-medium">{String(data)}</span>;
  }

  if (Array.isArray(data)) {
    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {data.map((item, i) => (
          <span key={i} className="px-1.5 py-0.5 bg-accent rounded text-[10px]">{String(item)}</span>
        ))}
      </div>
    );
  }

  return (
    <div className={`space-y-3 ${depth > 0 ? "pl-3 border-l border-border/30 ml-1" : ""}`}>
      {Object.entries(data).map(([key, value]) => (
        <div key={key} className="space-y-1">
          <span className="text-[10px] text-muted-foreground uppercase block font-medium tracking-tight">
            {key.replace(/_/g, " ")}
          </span>
          <div className="text-xs">
            <GenericDataRenderer data={value} depth={depth + 1} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdvancedDataCard({ data }: AdvancedDataCardProps) {
  if (!data) return null;

  // Check if it looks like the Zoop schema to use premium rendering
  const isZoopSchema = data.call_metadata || data.business_profile || data.selling_channels;

  return (
    <div className="rounded-lg border border-border/50 bg-muted/10 p-4 space-y-5 mb-4">
      <div className="flex items-center gap-2 mb-2 border-b border-border/30 pb-2">
        <Activity className="h-4 w-4 text-emerald-500" />
        <h3 className="text-sm font-semibold tracking-wide">Extracted Analysis</h3>
      </div>

      {isZoopSchema ? (
        <div className="space-y-4">
          {/* Call Metadata */}
          {data.call_metadata && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Activity className="h-3 w-3" /> Metadata
              </h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-background/50 border rounded p-2">
                  <span className="text-[10px] text-muted-foreground uppercase block">Call Status</span>
                  <span className="font-medium">{data.call_metadata.call_status}</span>
                </div>
                <div className="bg-background/50 border rounded p-2">
                  <span className="text-[10px] text-muted-foreground uppercase block">Callback</span>
                  <span className="font-medium">
                    {data.call_metadata.callback_requested ? "Yes" : "No"} 
                    {data.call_metadata.callback_time ? ` (${data.call_metadata.callback_time})` : ""}
                  </span>
                </div>
                {data.call_metadata.disqualification_reason && (
                  <div className="bg-background/50 border rounded p-2 col-span-2">
                    <span className="text-[10px] text-muted-foreground uppercase block">Disqualified Reason</span>
                    <span className="font-medium text-red-400">{data.call_metadata.disqualification_reason}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Business Profile */}
          {data.business_profile && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <ShoppingBag className="h-3 w-3" /> Business Profile
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="secondary" className="text-[10px] font-normal">
                    Has Business: {data.business_profile.has_business}
                  </Badge>
                  {data.business_profile.seller_persona?.map((p: string) => (
                    <Badge key={p} variant="outline" className="text-[10px] bg-blue-500/10 text-blue-500 border-blue-500/20">
                      {p}
                    </Badge>
                  ))}
                </div>
                {data.business_profile.product_categories?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    <span className="text-[10px] text-muted-foreground mt-0.5 mr-1">Categories:</span>
                    {data.business_profile.product_categories.map((c: string) => (
                      <span key={c} className="px-1.5 py-0.5 bg-accent rounded text-[10px]">{c}</span>
                    ))}
                  </div>
                )}
                {data.business_profile.business_description_raw && (
                  <p className="italic text-muted-foreground bg-background/50 p-2 rounded border">
                    "{data.business_profile.business_description_raw}"
                  </p>
                )}
                {data.business_profile.red_flag?.is_flagged && (
                  <p className="text-red-400 font-medium">
                    🚩 Red Flag: {data.business_profile.red_flag.reason}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Selling Channels & Live Selling */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {data.selling_channels && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Target className="h-3 w-3" /> Channels
                </h4>
                <div className="text-xs space-y-1">
                  <p>Mode: <span className="font-medium">{data.selling_channels.selling_mode}</span></p>
                  <p>On Marketplaces: <span className="font-medium">{data.selling_channels.listed_on_marketplaces}</span></p>
                  {data.selling_channels.marketplaces?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {data.selling_channels.marketplaces.map((m: string) => (
                        <span key={m} className="px-1.5 py-0.5 bg-violet-500/10 text-violet-500 rounded text-[9px] font-medium">{m}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {data.live_selling && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Radio className="h-3 w-3" /> Live Selling
                </h4>
                <div className="text-xs space-y-1">
                  <p>Status: <span className="font-medium">{data.live_selling.live_selling_status}</span></p>
                  <p>Frequency: <span className="font-medium">{data.live_selling.live_selling_frequency}</span></p>
                  {data.live_selling.live_selling_platforms?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {data.live_selling.live_selling_platforms.map((p: string) => (
                        <span key={p} className="px-1.5 py-0.5 bg-orange-500/10 text-orange-500 rounded text-[9px] font-medium">{p}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Intent & Funnel */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {data.intent && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Activity className="h-3 w-3" /> Intent
                </h4>
                <div className="text-xs space-y-1">
                  <p>Level: <span className="font-medium capitalize">{data.intent.intent_level}</span></p>
                  {data.intent.intent_tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {data.intent.intent_tags.map((t: string) => (
                        <span key={t} className="px-1.5 py-0.5 bg-green-500/10 text-green-500 rounded text-[9px] font-medium">{t}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            {data.funnel && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Target className="h-3 w-3" /> Funnel
                </h4>
                <div className="text-xs space-y-1">
                  <p>Stage: <span className="font-medium capitalize">{data.funnel.funnel_stage?.replace(/_/g, " ")}</span></p>
                  <p>Next Action: <span className="font-medium capitalize">{data.funnel.next_action?.replace(/_/g, " ")}</span></p>
                </div>
              </div>
            )}
          </div>

          {/* Notes */}
          {data.notes?.agent_notes && (
            <div className="space-y-2 pt-2 border-t border-border/30">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <FileText className="h-3 w-3" /> Agent Notes
              </h4>
              <p className="text-xs italic bg-background/50 p-2 rounded border">
                {data.notes.agent_notes}
              </p>
            </div>
          )}
        </div>
      ) : (
        <GenericDataRenderer data={data} />
      )}
    </div>
  );
}
