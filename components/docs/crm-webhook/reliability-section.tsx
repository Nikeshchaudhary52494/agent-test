"use client";

import { RotateCcw, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ReliabilitySection() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-blue-400" />
              Retry Policy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground leading-relaxed">
              If your endpoint returns anything other than a 2xx status code or times out (5s), Thinkly will attempt <strong>one retry</strong> after a 2-second delay.
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              Deduplication
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Use the <code className="text-[11px]">X-Idempotency-Key</code> header to prevent duplicate processing. This key is the unique <code className="text-[11px]">call.uid</code> and is stable across retries.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="rounded-lg border border-border/40 overflow-hidden mt-4">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 border-b border-border/40">
            <tr>
              <th className="px-4 py-3 font-medium">Header</th>
              <th className="px-4 py-3 font-medium">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            <tr>
              <td className="px-4 py-3 font-mono text-[12px] font-semibold">X-Thinkly-Signature</td>
              <td className="px-4 py-3 text-xs text-muted-foreground">HMAC-SHA256 signature. Use for <strong>Authenticity</strong> verification.</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-mono text-[12px] font-semibold">X-Idempotency-Key</td>
              <td className="px-4 py-3 text-xs text-muted-foreground">Unique identifier for the call event. Use for <strong>Idempotency</strong>.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
