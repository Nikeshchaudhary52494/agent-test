import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { DateRangeDialog } from "@/components/shared/date-range-dialog";
import type { AgentOption, FilterKey } from "@/lib/types";
import type { DateFilterType } from "@/lib/date-filter";

const FILTERS: { label: string; value: FilterKey }[] = [
  { label: "All", value: "All" },
  { label: "Queued", value: "queued" },
  { label: "Calling", value: "calling" },
  { label: "Completed", value: "completed" },
  { label: "Failed", value: "failed" },
  { label: "Pending", value: "pending" },
  { label: "Needs Retry", value: "needs_retry" },
  { label: "Retry Scheduled", value: "retry_scheduled" },
  { label: "No Answer", value: "no_answer" },
];

interface CallHistoryFilterBarProps {
  search: string;
  filter: FilterKey;
  selectedAgentId: string;
  agentOptions: AgentOption[];
  dateFilter: DateFilterType;
  startDate?: string | null;
  endDate?: string | null;
  onSearchChange: (v: string) => void;
  onFilterChange: (v: FilterKey) => void;
  onAgentChange: (agentId: string) => void;
  onDateChange: (next: { filterType: DateFilterType; startDate: string | null; endDate: string | null }) => void;
  hideAgentFilter?: boolean;
  sortOrder: "asc" | "desc";
  onSortOrderChange: (v: "asc" | "desc") => void;
  outcomeFilter: string;
  onOutcomeFilterChange: (v: string) => void;
}

export function CallHistoryFilterBar({
  search,
  filter,
  selectedAgentId,
  agentOptions,
  dateFilter,
  startDate,
  endDate,
  onSearchChange,
  onFilterChange,
  onAgentChange,
  onDateChange,
  hideAgentFilter = false,
  sortOrder,
  onSortOrderChange,
  outcomeFilter,
  onOutcomeFilterChange,
}: CallHistoryFilterBarProps) {
  return (
    <>
    <div className="flex flex-col gap-4">
      {/* ── Row 1: Primary Controls ── */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or phone..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 bg-card/60 border-border/50 focus-visible:ring-primary/50 h-9 w-full"
          />
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeDialog
            filterType={dateFilter}
            startDate={startDate}
            endDate={endDate}
            onChange={onDateChange}
          />
          {!hideAgentFilter && (
            <select
              value={selectedAgentId}
              onChange={(e) => onAgentChange(e.target.value)}
              className="h-9 rounded-md border border-border/50 bg-card/60 px-3 text-xs text-foreground min-w-[130px] focus:outline-none focus:ring-1 focus:ring-primary/30"
            >
              <option value="all">All agents</option>
              {agentOptions.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={outcomeFilter}
            onChange={(e) => onOutcomeFilterChange(e.target.value)}
            className="h-9 rounded-md border border-border/50 bg-card/60 px-3 text-xs text-foreground min-w-[130px] focus:outline-none focus:ring-1 focus:ring-primary/30"
          >
            <option value="all">All Outcomes</option>
            <option value="interested">Interested</option>
            <option value="not_interested">Not Interested</option>
            <option value="low_interaction">Low Interaction</option>
            <option value="callback">Callback</option>
            <option value="voicemail">Voicemail</option>
            <option value="no_answer">No Answer</option>
          </select>
          <select
            value={sortOrder}
            onChange={(e) => onSortOrderChange(e.target.value as "asc" | "desc")}
            className="h-9 rounded-md border border-border/50 bg-card/60 px-3 text-xs text-foreground min-w-[130px] focus:outline-none focus:ring-1 focus:ring-primary/30"
          >
            <option value="desc">Newest First</option>
            <option value="asc">Oldest First</option>
          </select>
        </div>
      </div>

      {/* ── Row 2: Status Pills ── */}
      <div className="flex items-center gap-1.5 flex-wrap border-t border-border/30 pt-3">
        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mr-2">Status:</span>
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => onFilterChange(f.value)}
            className={cn(
              "rounded-full px-3 py-1 text-[11px] font-medium border transition-all duration-150 cursor-pointer whitespace-nowrap",
              filter === f.value
                ? "bg-primary text-primary-foreground border-transparent shadow-sm"
                : "border-border/50 text-muted-foreground hover:border-foreground/30 hover:text-foreground bg-transparent"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
    </>
  );
}
