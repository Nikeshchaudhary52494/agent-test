"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Settings, Trash2, Bot, Heart } from "lucide-react";
import type { PhoneNumber } from "@/lib/types";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { ConfigureNumberModal } from "./configure-number-modal";

const TYPE_STYLES: Record<PhoneNumber["type"], string> = {
  Inbound: "border-blue-400/30 text-blue-400 bg-blue-400/10",
  Outbound: "border-violet-400/30 text-violet-400 bg-violet-400/10",
  Both: "border-emerald-400/30 text-emerald-400 bg-emerald-400/10",
};

const getHealthScoreStyles = (score: number) => {
  if (score >= 80) {
    return "border-emerald-500/30 text-emerald-400 bg-emerald-500/10 fill-emerald-400/20 shadow-[0_0_8px_-2px_rgba(16,185,129,0.3)]";
  }
  if (score >= 40) {
    return "border-amber-500/30 text-amber-400 bg-amber-500/10 fill-amber-400/20 shadow-[0_0_8px_-2px_rgba(245,158,11,0.3)]";
  }
  return "border-rose-500/30 text-rose-400 bg-rose-500/10 fill-rose-400/20 shadow-[0_0_8px_-2px_rgba(244,63,94,0.3)]";
};

type PhoneNumbersListProps = {
  numbers: PhoneNumber[];
  onRefresh?: () => void;
};

export function PhoneNumbersList({
  numbers,
  onRefresh,
}: PhoneNumbersListProps) {
  const [configuringNumber, setConfiguringNumber] =
    useState<PhoneNumber | null>(null);
  return (
    <div className="rounded-xl border border-border/50 overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border/50">
            <TableHead className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Number
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Label
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Type
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Status
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">
              Assigned Agent
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Health
            </TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Usage
            </TableHead>

            <TableHead className="text-xs font-semibold text-muted-foreground uppercase tracking-wider text-right">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {numbers.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={6}
                className="h-24 text-center text-sm text-muted-foreground"
              >
                No phone numbers found.
              </TableCell>
            </TableRow>
          ) : (
            numbers.map((num, i) => (
              <TableRow
                key={num.id}
                className={cn(
                  "border-b border-border/30 hover:bg-accent/20 transition-colors duration-100 animate-fade-in",
                  `stagger-${Math.min(i + 1, 5)}`,
                )}
              >
                <TableCell className="font-mono text-sm font-medium">
                  {num.number}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {num.label}
                </TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={cn("text-xs", TYPE_STYLES[num.type])}
                  >
                    {num.type}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full shrink-0",
                        num.status === "Active"
                          ? "bg-emerald-400 shadow-[0_0_6px_1px_--theme(--color-emerald-400/50%)]"
                          : "bg-muted-foreground",
                      )}
                    />
                    <span
                      className={cn(
                        "text-sm",
                        num.status === "Active"
                          ? "text-emerald-400"
                          : "text-muted-foreground",
                      )}
                    >
                      {num.status}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {num.assignedAgentLabels.length === 0 ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm uppercase font-semibold text-muted-foreground">
                        {num.assignedAgentLabels.join(", ")}
                      </span>
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  {num.healthScore !== undefined ? (
                    <Badge
                      variant="outline"
                      className={cn(
                        "flex items-center gap-1.5 w-fit font-bold transition-colors",
                        getHealthScoreStyles(num.healthScore).split(" ").slice(0, 3).join(" ")
                      )}
                    >
                      <Heart className={cn("h-3 w-3", getHealthScoreStyles(num.healthScore).split(" ").slice(3).join(" "))} />
                      {num.healthScore}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground text-xs">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <div className="text-sm font-medium tabular-nums">
                    {num.monthlyMinutes.toFixed(2)} <span className="text-[10px] text-muted-foreground uppercase">Min</span>
                  </div>
                </TableCell>

                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfiguringNumber(num)}
                    className="h-8 px-3 text-[10px] uppercase font-bold tracking-wider border-border/50 bg-card/60 hover:bg-white hover:border-primary transition-all rounded-lg"
                  >
                    <Settings className="h-3 w-3 mr-1.5" />
                    Configure
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <ConfigureNumberModal
        open={!!configuringNumber}
        onOpenChange={(open) => !open && setConfiguringNumber(null)}
        number={configuringNumber}
        onSuccess={() => {
          onRefresh?.();
          setConfiguringNumber(null);
        }}
      />
    </div>
  );
}
