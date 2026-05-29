import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/status-badge";
import { CallHistoryRowActions } from "./call-history-row-actions";
import { cn } from "@/lib/utils";
import type { LeadJob } from "@/lib/types";

const HEADERS = ["Name / Phone", "Store Name", "Agent", "Call", "Outcome", "Source", "Charged", "Updated"];

interface CallHistoryTableContentProps {
  rows: LeadJob[];
  onRowClick: (job: LeadJob) => void;
}

export function CallHistoryTableContent({ rows, onRowClick }: CallHistoryTableContentProps) {
  return (
    <div className="rounded-xl border border-border/50 overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border/50">
            {HEADERS.map((h) => (
              <TableHead
                key={h}
                className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap"
              >
                {h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="h-32 text-center text-muted-foreground text-sm">
                No leads match your filters.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((job, i) => (
              <TableRow
                key={job.id}
                tabIndex={0}
                role="button"
                className={cn(
                  "group border-b border-border/30 hover:bg-accent/20 cursor-pointer",
                  "outline-none focus-visible:bg-accent/30 transition-colors duration-100",
                  "animate-fade-in",
                  `stagger-${Math.min(i + 1, 6)}`
                )}
                onClick={() => onRowClick(job)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onRowClick(job);
                  }
                }}
              >
                <TableCell className="min-w-[140px]">
                  <p className="text-sm font-medium leading-tight">{job.name}</p>
                  <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
                  {job.phone.startsWith("omnidim_") ? (
                    <span className="italic text-muted-foreground/50">No phone</span>
                  ) : job.phone}
                </p>
                </TableCell>

                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                  {job.storeName || "—"}
                </TableCell>

                <TableCell className="text-xs text-muted-foreground whitespace-nowrap hidden sm:table-cell">
                  {job.agentLabel || "—"}
                </TableCell>
                <TableCell><StatusBadge status={job.call.status}     size="xs" /></TableCell>
                <TableCell>
                  {job.call.outcome ? (
                    <span className="text-[10px] font-medium uppercase tracking-tight text-muted-foreground bg-muted/30 px-1.5 py-0.5 rounded border border-border/50">
                      {job.call.outcome.replace("_", " ")}
                    </span>
                  ) : (
                    <span className="text-muted-foreground/30">—</span>
                  )}
                </TableCell>


                <TableCell className="text-xs text-muted-foreground hidden sm:table-cell whitespace-nowrap">
                  <span className={cn(
                    "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                    job.source === "TEST" ? "bg-amber-500/10 text-amber-600 border border-amber-500/20" :
                    job.source === "CSV" ? "bg-blue-500/10 text-blue-600 border border-blue-500/20" :
                    "bg-slate-500/10 text-slate-600 border border-slate-500/20"
                  )}>
                    {job.source}
                  </span>
                </TableCell>

                <TableCell className="text-xs font-mono text-muted-foreground whitespace-nowrap">
                  {job.call.balanceUsed || (job.call.status === "completed" ? "₹0.00" : "—")}
                </TableCell>

                <TableCell className="text-xs text-muted-foreground whitespace-nowrap hidden sm:table-cell">
                  {job.lastUpdated}
                </TableCell>


              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
