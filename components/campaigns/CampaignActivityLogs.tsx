import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Clock } from "lucide-react";
import { format } from "date-fns";

interface LogEntry {
  id: string;
  datetime: string;
  activity_type: string;
  initiated_by: string;
  description: string;
}

interface CampaignActivityLogsProps {
  logs: LogEntry[];
  isLoading: boolean;
}

export function CampaignActivityLogs({ logs, isLoading }: CampaignActivityLogsProps) {
  return (
    <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
      <CardHeader className="pb-3 border-b border-border/50 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base font-semibold">Activity Logs</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">Real-time campaign execution events</p>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/20 border-b border-border/50">
              <tr>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 font-medium">Activity</th>
                <th className="px-4 py-3 font-medium">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {isLoading ? (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">Loading logs...</td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">No activity logs found.</td>
                </tr>
              ) : (
                logs.map(log => (
                  <tr key={log.id} className="hover:bg-muted/10 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-xs">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        {format(new Date(log.datetime), "HH:mm:ss")}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                        log.activity_type === "Completed" ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" :
                        log.activity_type === "Failed"    ? "bg-red-500/10 text-red-400 border-red-500/20" :
                        log.activity_type === "Launched"  ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
                        "bg-muted/20 text-muted-foreground border-border/50"
                      }`}>
                        {log.activity_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {log.description}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
