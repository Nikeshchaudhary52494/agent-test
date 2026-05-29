"use client";

import React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface EmergingFAQsProps {
  faqs: { question: string; count: number }[];
}

export function EmergingFAQs({ faqs }: EmergingFAQsProps) {
  return (
    <Card className="border-border/40 bg-card/30 overflow-hidden flex flex-col">
      <CardHeader className="border-b border-border/20 py-3">
        <CardTitle className="text-[12px] font-bold uppercase tracking-widest">
          Emerging FAQs
        </CardTitle>
        <CardDescription className="text-[10px] uppercase tracking-tight">
          Customer query keywords
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1 p-0 overflow-auto">
        <div className="divide-y divide-border/10">
          {faqs.map((faq, i) => (
            <div
              key={i}
              className="flex items-center justify-between p-3 hover:bg-muted/10 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <span className="text-[12px] font-bold text-muted-foreground/60 w-4">
                  {i + 1}.
                </span>
                <p className="text-[12px] font-medium leading-tight">{faq.question}</p>
              </div>
              <Badge
                variant="outline"
                className="text-[10px] h-4 px-1.5 font-bold uppercase border-border/60"
              >
                {faq.count} Interactions
              </Badge>
            </div>
          ))}
          {faqs.length === 0 && (
            <div className="p-8 text-center text-muted-foreground/40 italic text-sm">
              No FAQ data recorded yet.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
