"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { AI_READY_GUIDE } from "@/app/(dashboard)/docs/crm-webhook/constants";

export function CrmWebhookHeader() {
  const copyGuide = () => {
    navigator.clipboard.writeText(AI_READY_GUIDE);
    toast.success("AI-Ready Guide copied");
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild className="-ml-3 text-muted-foreground hover:text-foreground gap-2">
          <Link href="/integrations">
            <ArrowLeft className="h-4 w-4" />
            Back to Integrations
          </Link>
        </Button>

        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-[#1DAFC6]/10 flex items-center justify-center border border-[#1DAFC6]/20">
            <BookOpen className="h-6 w-6 text-[#1DAFC6]" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">CRM Webhook Developer Guide</h1>
            <p className="text-muted-foreground mt-1">Implement secure, real-time synchronization of AI call completion data.</p>
          </div>
        </div>
      </div>

      <Button
        variant="outline"
        size="sm"
        className="mt-6 sm:mt-0 gap-2 text-xs h-9 rounded-xl border-[#1DAFC6]/30 bg-[#1DAFC6]/5 text-[#1DAFC6] hover:bg-[#1DAFC6]/10"
        onClick={copyGuide}
      >
        <span>Copy Page</span>
      </Button>
    </div>
  );
}
