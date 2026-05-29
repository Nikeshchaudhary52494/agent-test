"use client";

import React from "react";
import { ChevronDown, Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DateRangeDialog } from "@/components/shared/date-range-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { DateFilterType } from "@/lib/date-filter";

interface AnalyticsHeaderProps {
  dateFilter: {
    filterType: DateFilterType;
    startDate: string | null;
    endDate: string | null;
  };
  setDateFilter: (filter: any) => void;
  viewType: string;
  setViewType: (view: string) => void;
  entities: { agents: any[]; campaigns: any[] };
  selectedItems: string[];
  setSelectedItems: (items: string[]) => void;
}

export function AnalyticsHeader({
  dateFilter,
  setDateFilter,
  viewType,
  setViewType,
  entities,
  selectedItems,
  setSelectedItems,
}: AnalyticsHeaderProps) {
  const itemsToSelect = viewType === "test" ? entities.agents : entities.campaigns;
  const selectedCount = selectedItems.length;

  const toggleSelection = (id: string) => {
    setSelectedItems(
      selectedItems.includes(id)
        ? selectedItems.filter((i) => i !== id)
        : [...selectedItems, id]
    );
  };

  const selectAll = () => {
    setSelectedItems(itemsToSelect.map((i) => i.id));
  };

  const clearAll = () => {
    setSelectedItems([]);
  };

  const removeSelected = (id: string) => {
    setSelectedItems(selectedItems.filter((i) => i !== id));
  };

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Overall Analytics</h2>
        <p className="text-sm text-muted-foreground">
          Monitor performance across all your voice agents.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <DateRangeDialog
          filterType={dateFilter.filterType}
          startDate={dateFilter.startDate}
          endDate={dateFilter.endDate}
          onChange={(next) => setDateFilter(next)}
        />

        <Separator orientation="vertical" className="h-6 hidden md:block" />

        <div className="flex items-center gap-3">
          <div className="flex items-center p-1 bg-muted/40 rounded-lg border border-border/50">
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => {
                      setViewType("live");
                      setSelectedItems([]); // Clear selection when switching views
                    }}
                    className={`px-4 py-1.5 text-[10px] uppercase font-bold tracking-widest rounded-md transition-all ${
                      viewType === "live"
                        ? "bg-card text-foreground shadow-sm ring-1 ring-border/50"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Live
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-[10px] font-bold uppercase tracking-wider bg-zinc-900 text-white border-zinc-800">
                  Real campaign traffic
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => {
                      setViewType("test");
                      setSelectedItems([]); // Clear selection when switching views
                    }}
                    className={`px-4 py-1.5 text-[10px] uppercase font-bold tracking-widest rounded-md transition-all ${
                      viewType === "test"
                        ? "bg-card text-foreground shadow-sm ring-1 ring-border/50"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Test
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-[10px] font-bold uppercase tracking-wider bg-zinc-900 text-white border-zinc-800">
                  Simulator & playground tests
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-9 text-[10px] uppercase font-bold tracking-wider px-4 border-border/50 bg-card/60 hover:bg-muted/50 transition-colors min-w-[160px] justify-between"
              >
                <div className="flex items-center">
                  <Filter className="size-3 mr-2 text-muted-foreground" />
                  {selectedCount === itemsToSelect.length
                    ? `All ${viewType === "test" ? "Agents" : "Campaigns"}`
                    : `${selectedCount} Selected`}
                </div>
                <ChevronDown className="size-3 ml-2 text-muted-foreground/60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-64 bg-card border-border/50 p-2"
              onCloseAutoFocus={(e) => e.preventDefault()}
            >
              <div className="px-1 py-1.5 min-h-[40px] flex flex-wrap gap-1.5 items-center">
                {selectedCount > 0 ? (
                  selectedItems.map((id) => {
                    const item = itemsToSelect.find((i) => i.id === id);
                    if (!item) return null;
                    return (
                      <Badge
                        key={id}
                        variant="secondary"
                        className="h-5 px-1.5 gap-1 text-[8px] uppercase tracking-wider font-bold border-border/50 bg-muted/40 hover:bg-muted/60 transition-colors"
                      >
                        {item.name}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeSelected(id);
                          }}
                          className="hover:text-foreground transition-colors"
                        >
                          <X className="size-2.5" />
                        </button>
                      </Badge>
                    );
                  })
                ) : (
                  <span className="text-[10px] uppercase tracking-widest text-muted-foreground/60 px-1 font-bold">
                    Filter by {viewType === "test" ? "Agents" : "Campaigns"}
                  </span>
                )}
              </div>
              <DropdownMenuSeparator className="bg-border/30" />
              <div className="grid grid-cols-2 gap-1 p-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-[9px] uppercase font-bold h-7"
                  onClick={(e) => {
                    e.stopPropagation();
                    selectAll();
                  }}
                >
                  Select All
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-[9px] uppercase font-bold h-7 text-destructive hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearAll();
                  }}
                >
                  Clear All
                </Button>
              </div>
              <DropdownMenuSeparator className="bg-border/30" />
              <div className="max-h-[300px] overflow-auto">
                {itemsToSelect.map((item) => (
                  <DropdownMenuCheckboxItem
                    key={item.id}
                    checked={selectedItems.includes(item.id)}
                    onCheckedChange={() => toggleSelection(item.id)}
                    onSelect={(e) => e.preventDefault()}
                    className="text-xs font-medium py-2 focus:bg-primary/5"
                  >
                    {item.name}
                  </DropdownMenuCheckboxItem>
                ))}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}
