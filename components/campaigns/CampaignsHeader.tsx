"use client";

import React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export function CampaignsHeader() {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Bulk Call Campaigns</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage and monitor your automated outreach campaigns.
        </p>
      </div>
      <Button asChild className="gap-2">
        <Link href="/campaigns/new">
          <Plus className="h-4 w-4" />
          Create New Campaign
        </Link>
      </Button>
    </div>
  );
}
