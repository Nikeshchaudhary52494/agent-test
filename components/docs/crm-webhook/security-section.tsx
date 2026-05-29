"use client";

import { ShieldCheck, Lock, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "../code-block";

export function SecuritySection() {
  return (
    <Card className="border-border/50">
      <CardContent className="pt-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-foreground font-semibold">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Step 1: Authenticity
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Verify the <code className="text-[11px]">X-Thinkly-Signature</code> using your hex-encoded secret and the <strong>raw request body buffer</strong>. Use a timing-safe comparison.
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-foreground font-semibold">
              <Lock className="h-4 w-4 text-indigo-400" />
              Step 2: Confidentiality
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Decrypt the payload using <strong>AES-256-GCM</strong>. Your secret is the 32-byte key. The <code className="text-[11px]">iv</code> and <code className="text-[11px]">tag</code> are provided in the root JSON envelope.
            </p>
          </div>
        </div>

        <div className="space-y-4 pt-4 border-t border-border/40">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            Node.js (Express) Integration
            <Badge variant="secondary" className="text-[10px] py-0">Recommended</Badge>
          </h3>

          <div className="bg-amber-400/5 border border-amber-400/20 rounded-lg p-3 flex items-start gap-3 mb-4">
            <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-[12px] text-amber-700 dark:text-amber-400/90 leading-snug">
              <strong>Raw Body Capture:</strong> Verification will fail if you use the parsed <code className="text-[11px]">req.body</code>. You must capture the raw Buffer before it reaches your JSON parser.
            </p>
          </div>

          <CodeBlock
            title="server.js"
            language="javascript"
            code={`const express = require('express');
const crypto = require('crypto');
const app = express();

// 1. Capture raw body for signature verification
app.use(express.json({
  verify: (req, res, buf) => { req.rawBody = buf; }
}));

const SECRET_HEX = '...'; // Your 64-char hex secret

app.post('/webhook', (req, res) => {
  const signature = req.headers['x-thinkly-signature'];
  const secret = Buffer.from(SECRET_HEX, 'hex');

  // 2. Timing-safe Signature Check
  const hmac = crypto.createHmac('sha256', secret);
  const expectedSig = hmac.update(req.rawBody).digest('hex');
  
  const isValid = crypto.timingSafeEqual(
    Buffer.from(signature, 'hex'),
    Buffer.from(expectedSig, 'hex')
  );

  if (!isValid) return res.status(401).end();

  // 3. AES-256-GCM Decryption
  const { iv, tag, data } = req.body;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm', 
    secret, 
    Buffer.from(iv, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tag, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(data, 'hex')),
    decipher.final()
  ]).toString('utf8');

  const payload = JSON.parse(decrypted);
  console.log('Processed Call:', payload.call_id);

  res.status(200).send('OK');
});`}
          />
        </div>
      </CardContent>
    </Card>
  );
}
