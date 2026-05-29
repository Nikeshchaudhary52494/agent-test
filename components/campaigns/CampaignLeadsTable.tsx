import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";

interface Lead {
  id: string;
  status: string;
  variables: any;
  phone_e164?: string;
}

interface CampaignLeadsTableProps {
  leads: Lead[];
  statusMeta: Record<string, { label: string; className: string }>;
}

export function CampaignLeadsTable({ leads, statusMeta }: CampaignLeadsTableProps) {
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
      <CardHeader className="pb-3 border-b border-border/50">
        <CardTitle className="text-base font-semibold">Campaign Leads</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/20 border-b border-border/50">
              <tr>
                <th className="px-4 py-3 font-medium">Lead ID</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Phone Number</th>
                <th className="px-4 py-3 font-medium">Store</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Variables</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No leads found.</td>
                </tr>
              ) : (
                leads.map(lead => {
                  const meta = statusMeta[lead.status] || { label: "Queued", className: "text-muted-foreground" };
                  const leadName = lead.variables?.seller_name || lead.variables?.name || "—";
                  const storeName = lead.variables?.store_name || lead.variables?.business_name || "—";
                  
                  return (
                    <tr key={lead.id} className="hover:bg-muted/10 transition-colors group">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <code className="text-[10px] text-muted-foreground font-mono bg-muted/40 px-1.5 py-0.5 rounded">
                            {lead.id.slice(0, 8)}...
                          </code>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => copyToClipboard(lead.id)}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium whitespace-nowrap">{leadName}</td>
                      <td className="px-4 py-3 font-mono text-sm whitespace-nowrap">{lead.variables?.phone_number || lead.phone_e164 || "Unknown"}</td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{storeName}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={`text-xs ${meta.className}`}>{meta.label}</Badge>
                      </td>
                      <td className="px-4 py-3 max-w-[360px] truncate text-xs text-muted-foreground">
                        {Object.entries(lead.variables || {})
                          .filter(([k]) => !["internal_lead_id", "phone_number", "seller_name", "name", "store_name", "business_name"].includes(k))
                          .map(([k, v]) => `${k}: ${v}`)
                          .join("  ·  ")}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
