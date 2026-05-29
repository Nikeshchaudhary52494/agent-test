"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PropertyInclinationCardsProps {
  properties: { name: string; highInclination: number }[];
}

export function PropertyInclinationCards({ properties }: PropertyInclinationCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {properties.map((prop, i) => (
        <Card
          key={i}
          className="border-border/40 bg-card/30 transition-all duration-300 hover:border-foreground/20"
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {prop.name}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tighter">
              {prop.highInclination.toLocaleString()}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
