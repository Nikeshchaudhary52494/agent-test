"use client";

import { Card, CardContent, CardHeader, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "../code-block";

export function SchemaSection() {
  return (
    <Card className="border-border/50">
      <CardHeader>
        <CardDescription>Full call context, lead metadata, and AI-driven insights.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <CodeBlock
          title="decrypted_payload.json"
          language="json"
          code={`{
  "event_type": "call.completed",
  "call_id": "8f3a...b2c1",
  "call": {
    "direction": "outbound",
    "duration_seconds": 142,
    "transcript": "Agent: Hello... User: Hi...",
    "recording_url": "https://s3.thinklylabs.com/rec/...",
    "outcome": "completed"
  },
  "lead": {
    "full_name": "Jane Doe",
    "email": "jane@example.com",
    "company": "Thinkly Labs"
  },
  "analysis": {
    "summary": "The lead expressed high interest in the enterprise plan...",
    "sentiment": "Positive",
    "intent": "Demo Requested",
    "key_points": ["Cost efficient", "Scalable architecture"],
    "objections": []
  }
}`}
        />

        <div className="rounded-lg border border-border/40 overflow-hidden">
          <table className="w-full text-left text-[12px]">
            <thead className="bg-muted/50 border-b border-border/40">
              <tr>
                <th className="px-4 py-3 font-medium">Field</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 text-muted-foreground">
              <tr>
                <td className="px-4 py-3 font-mono text-foreground font-medium">call_id</td>
                <td className="px-4 py-3"><Badge variant="outline">string</Badge></td>
                <td className="px-4 py-3 italic">Unique UUID for the call record.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono text-foreground font-medium">call.recording_url</td>
                <td className="px-4 py-3"><Badge variant="outline">string | null</Badge></td>
                <td className="px-4 py-3">Link to the MP3 recording. Null if recording is disabled.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono text-foreground font-medium">analysis.key_points</td>
                <td className="px-4 py-3"><Badge variant="outline">string[]</Badge></td>
                <td className="px-4 py-3">Array of primary insights captured by AI.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
