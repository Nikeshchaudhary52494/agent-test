export const AI_READY_GUIDE = `
# Thinkly CRM Webhook - Developer Integration Guide

## Overview
Thinkly sends real-time webhooks whenever an AI call completes. Because these payloads contain sensitive PII (transcripts and recordings), we use a two-step security model:
1. **Authenticity**: HMAC-SHA256 signature verification.
2. **Confidentiality**: AES-256-GCM encryption of the payload body.

## 1. Setup Process
1. Configure your HTTPS endpoint in the Thinkly Dashboard.
2. Store your **Signing Secret**. It is a 32-byte (64 character) hex-encoded string.

## 2. Delivery & Reliability
- **Method**: POST (application/json)
- **Timeout**: Your endpoint must return HTTP 200/201 within 5 seconds.
- **Retries**: If delivery fails, we retry once after 2 seconds.
- **Idempotency**: Use the \`X-Idempotency-Key\` (the stable \`call.uid\`) to prevent duplicate processing across retries.

## 3. Implementation (Node.js/Express)
\`\`\`javascript
const crypto = require('crypto');

// IMPORTANT: You must capture the raw request body as a Buffer for signature verification
app.use(express.json({
  verify: (req, res, buf) => { req.rawBody = buf; }
}));

function verifyAndDecrypt(req, secretHex) {
  const secret = Buffer.from(secretHex, 'hex');
  const signature = req.headers['x-thinkly-signature'];
  
  // 1. Timing-safe Signature Verification
  const hmac = crypto.createHmac('sha256', secret);
  const expectedSig = hmac.update(req.rawBody).digest('hex');
  
  if (!crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expectedSig, 'hex'))) {
    throw new Error('Invalid signature');
  }

  // 2. AES-256-GCM Decryption
  const { iv, tag, data } = req.body;
  const decipher = crypto.createDecipheriv('aes-256-gcm', secret, Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(tag, 'hex'));
  
  return JSON.parse(decipher.update(data, 'hex', 'utf8') + decipher.final('utf8'));
}
\`\`\`

## 4. Payload Schema (call.completed)
- \`call_id\`: string (UUID)
- \`call\`: { 
    direction: "outbound" | "inbound", 
    duration_seconds: number, 
    transcript: string, 
    recording_url: string | null,
    outcome: string 
  }
- \`lead\`: { full_name: string, email: string | null, company: string | null }
- \`analysis\`: { 
    summary: string, 
    sentiment: string, 
    intent: string, 
    key_points: string[], 
    objections: string[] 
  }
`.trim();
