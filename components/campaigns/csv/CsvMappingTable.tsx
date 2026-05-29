"use client";

import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

interface CsvMappingTableProps {
  scriptVariables: string[];
  headers: string[];
  mapping: Record<string, string>;
  setMapping: (mapping: Record<string, string>) => void;
  onBack: () => void;
  onNext: () => void;
  isSubmitting?: boolean;
  nextButtonText?: string;
}

export function CsvMappingTable({
  scriptVariables,
  headers,
  mapping,
  setMapping,
  onBack,
  onNext,
  isSubmitting = false,
  nextButtonText = "Next →",
}: CsvMappingTableProps) {
  return (
    <div className="space-y-6 py-4">
      <p className="text-sm text-muted-foreground">
        Match each variable from the agent&apos;s script to the corresponding column in your CSV.
      </p>

      <div className="rounded-lg border border-border/50 bg-card/60 overflow-hidden">
        <div className="grid grid-cols-2 gap-4 bg-muted/40 p-3 border-b border-border/50 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
          <div>Agent Variable</div>
          <div>CSV Column</div>
        </div>
        <div className="divide-y divide-border/50">
          {["phone_number", ...(scriptVariables || [])].map((varName) => {
            const isPhone = varName === "phone_number";
            return (
              <div
                key={varName}
                className={`grid grid-cols-2 gap-4 items-center px-3 py-2.5 ${
                  isPhone ? "bg-red-500/5" : "hover:bg-muted/10"
                } transition-colors`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${
                      isPhone ? "bg-red-500" : "bg-primary"
                    }`}
                  />
                  <code className="text-xs font-mono">{varName}</code>
                  {isPhone && (
                    <span className="text-[10px] text-red-500 font-semibold">
                      Required
                    </span>
                  )}
                </div>
                <select
                  className={`flex h-9 w-full rounded-md border bg-background px-2 py-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isPhone && !mapping[varName]
                      ? "border-red-500/50"
                      : "border-input"
                  }`}
                  value={mapping[varName] ?? ""}
                  onChange={(e) =>
                    setMapping({ ...mapping, [varName]: e.target.value })
                  }
                >
                  <option value="">-- Select CSV Column --</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-between items-center pt-4 border-t border-border/50">
        <Button variant="ghost" onClick={onBack} disabled={isSubmitting}>
          Back
        </Button>
        <Button
          onClick={onNext}
          disabled={isSubmitting}
          className="h-10 px-6 bg-[#00cfc1] hover:bg-[#00cfc1]/90 text-black font-bold flex items-center gap-2 rounded-lg"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {nextButtonText}
        </Button>
      </div>
    </div>
  );
}
