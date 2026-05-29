"use client";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import Link from "next/link";

interface StepProgressBarProps {
  step: number;
  totalSteps?: number;
}

export function StepProgressBar({ step, totalSteps = 4 }: StepProgressBarProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Create Bulk Campaign</h2>
          <p className="text-sm text-muted-foreground mt-1">Step {step} of {totalSteps}</p>
        </div>
        <Button variant="ghost" size="icon" asChild className="rounded-full h-10 w-10 hover:bg-muted">
          <Link href="/campaigns">
            <X className="h-5 w-5" />
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-2">
        {Array.from({ length: totalSteps }, (_, i) => i + 1).map((s) => (
          <div key={s} className="flex-1 h-2 rounded-full bg-secondary overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${step >= s ? "bg-primary" : "bg-transparent"}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
