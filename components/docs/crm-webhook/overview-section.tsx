"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";

export function OverviewSection() {
  return (
    <Card className="border-border/50">
      <CardContent className="pt-6 space-y-4 text-sm text-muted-foreground leading-relaxed">
        <p>
          Thinkly dispatches a webhook event immediately after an AI voice call reaches a terminal state (completed, failed, or busy).
          Because payloads contain sensitive PII (transcripts and recordings), they are <strong>encrypted at rest</strong> during transit.
        </p>
        <ol className="list-decimal list-inside space-y-3 ml-2">
          <li>Navigate to the <Link href="/integrations" className="text-primary font-medium hover:underline">Integrations</Link> page.</li>
          <li>Activate the <strong>CRM Webhook</strong> and enter your <strong>HTTPS URL</strong>.</li>
          <li>Securely store the <strong>Signing Secret</strong>. It is a <strong>32-byte hex string</strong> (64 characters).</li>
        </ol>
      </CardContent>
    </Card>
  );
}
