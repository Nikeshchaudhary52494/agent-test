"use client";

import { useState, useEffect } from "react";
import { TableSkeleton }       from "@/components/shared/loading-skeletons";
import { CallHistoryDrawer }          from "@/components/call-history/call-history-drawer";
import { CallHistoryFilterBar }      from "./call-history-filter-bar";
import { CallHistoryTableContent }   from "./call-history-table-content";
import { CallHistoryPagination }     from "./call-history-pagination";
import { useDebounce }         from "@/hooks/use-debounce";
import type { AgentOption, LeadJob, FilterKey } from "@/lib/types";
import type { DateFilterType } from "@/lib/date-filter";

type CallHistoryTableProps = {
  search: string;
  filter: FilterKey;
  selectedAgentId: string;
  dateFilter: DateFilterType;
  startDate?: string | null;
  endDate?: string | null;
  agentOptions: AgentOption[];
  onAgentChange: (agentId: string) => void;
  mode?: "live" | "test";
  campaignId?: string;
  compact?: boolean;
  sortOrder?: "asc" | "desc";
  outcomeFilter?: string;
};

export function CallHistoryTable({
  search,
  filter,
  selectedAgentId,
  dateFilter,
  startDate,
  endDate,
  agentOptions,
  onAgentChange,
  mode,
  campaignId,
  compact = false,
  sortOrder = "desc",
  outcomeFilter = "all",
}: CallHistoryTableProps) {
  const [page,       setPage]       = useState(1);
  const [drawer,     setDrawer]     = useState<LeadJob | null>(null);
  const [isFetching, setIsFetching] = useState(true);
  const [pageSize,   setPageSize]   = useState(10);
  
  const [data, setData] = useState<LeadJob[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const debouncedSearch = useDebounce(search, 400);

  useEffect(() => {
    async function fetchData() {
      setIsFetching(true);
      try {
        const params = new URLSearchParams({
          page: page.toString(),
          pageSize: pageSize.toString(),
          filter,
          filter_type: dateFilter,
        });
        if (startDate && endDate) {
          params.append("start_date", startDate);
          params.append("end_date", endDate);
        }
        if (selectedAgentId !== "all") {
          params.append("agent_id", selectedAgentId);
        }
        if (debouncedSearch) {
          params.append("search", debouncedSearch);
        }
        if (mode) {
          params.append("mode", mode);
        }
        if (campaignId) {
          params.append("campaign_id", campaignId);
        }
        if (sortOrder) {
          params.append("sort_order", sortOrder);
        }
        if (outcomeFilter && outcomeFilter !== "all") {
          params.append("outcome", outcomeFilter);
        }
        
        const res = await fetch(`/api/call-history?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(errData?.error || `Failed to fetch leads (${res.status})`);
        }
        
        const json = await res.json();
        if (json.data) {
          setData(json.data);
          setTotalPages(json.totalPages || 1);
          setTotalCount(json.totalCount || 0);
        }
      } catch (err) {
        console.error("Error fetching leads:", err);
      } finally {
        setIsFetching(false);
      }
    }
    
    fetchData();
  }, [debouncedSearch, filter, dateFilter, startDate, endDate, page, pageSize, selectedAgentId, refreshTrigger, sortOrder, outcomeFilter]);
  
  // Sync the open drawer with the latest data after a refresh
  useEffect(() => {
    if (drawer && data.length > 0) {
      const updated = data.find(d => d.id === drawer.id);
      if (updated && updated !== drawer) {
        setDrawer(updated);
      }
    }
  }, [data, drawer?.id]);
  

  useEffect(() => { setPage(1); }, [debouncedSearch, filter, dateFilter, startDate, endDate, selectedAgentId, sortOrder, outcomeFilter, pageSize]);

  return (
    <>
      {isFetching
        ? <TableSkeleton rows={10} cols={10} />
        : <CallHistoryTableContent rows={data} onRowClick={setDrawer} />
      }

      <CallHistoryPagination
        page={page}
        totalPages={totalPages}
        pageSize={pageSize}
        isFetching={isFetching}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />

      <CallHistoryDrawer
        lead={drawer}
        open={drawer !== null}
        onClose={() => setDrawer(null)}
      />
    </>
  );
}
