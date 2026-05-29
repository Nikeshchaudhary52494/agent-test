# The Variables Explained

## 1. `MAX_IN_AFTER` (Webhook Allocation)

**Location:**  
`app/api/webhooks/leads/route.ts`

**Value:** `16`

### What it does
Acts like a toll booth.

When 50 leads arrive, only the first 16 leads are allowed through for immediate calling. The remaining 34 are stored in the database queue to be processed later.

### Why we need it
If 1,000 leads arrive at once, trying to process all of them immediately would keep the web server busy for too long and could cause crashes or timeouts.

---

## 2. `CHUNK_SIZE` (Webhook Rate Limiting)

**Location:**  
`app/api/webhooks/leads/route.ts`

**Value:** `8`

### What it does
Acts like a traffic light for the 16 leads that passed the toll booth.

Instead of sending all 16 API requests to Omnidim at the exact same moment, the system sends them in batches (chunks) of 8, waits 5 seconds, then sends the next batch.

### Why we need it
Sending too many simultaneous requests can trigger Omnidim’s rate limits or overload their API.

Chunking keeps request flow controlled and stable.

---

## 3. `LEADS_PER_ACCOUNT` (Cron Fair-Share)

**Location:**  
`app/api/cron/drain-leads/route.ts`

**Value:** `8`

### What it does
Acts like a scoop size for the background cleanup process.

Every 30 minutes, the cron job picks a small batch from the leftover database queue. It can process a maximum of 8 leads per account during each run.

### Why we need it
If there are many leftover leads, processing them gradually prevents system overload and ensures one customer does not consume all processing capacity while others are waiting.