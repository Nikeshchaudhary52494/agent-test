"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DocSection } from "@/components/docs/doc-section";
import { CrmWebhookHeader } from "@/components/docs/crm-webhook/docs-header";
import { OverviewSection } from "@/components/docs/crm-webhook/overview-section";
import { ReliabilitySection } from "@/components/docs/crm-webhook/reliability-section";
import { SecuritySection } from "@/components/docs/crm-webhook/security-section";
import { SchemaSection } from "@/components/docs/crm-webhook/schema-section";

export default function CrmWebhookDocsPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-20 animate-fade-in">
      <CrmWebhookHeader />

      <DocSection number={1} title="Overview & Setup">
        <OverviewSection />
      </DocSection>

      <DocSection number={2} title="Reliability & Headers">
        <ReliabilitySection />
      </DocSection>

      <DocSection number={3} title="Security Model">
        <SecuritySection />
      </DocSection>

      <DocSection number={4} title="Event Schema: call.completed">
        <SchemaSection />
      </DocSection>

      {/* Support Footer */}
      <section className="py-12 border-t border-border/40 flex flex-col items-center text-center space-y-4">
        <p className="text-muted-foreground text-xs max-w-md mx-auto italic">
          For technical support, reach out at <strong>support@thinklylabs.com</strong>.
        </p>
        <Button variant="ghost" size="sm" asChild className="text-primary hover:text-primary hover:bg-primary/5">
          <Link href="/integrations" className="flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Integrations
          </Link>
        </Button>
      </section>
    </div>
  );
}
