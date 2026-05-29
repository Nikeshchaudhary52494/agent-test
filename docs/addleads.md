I have thoroughly investigated the backend code logic for the lead ingestion webhook (`app/api/webhooks/leads/route.ts`) and compared it with the frontend instructions shown in `components/campaigns/CampaignWebhookDialog.tsx`.

Here is the confirmation of the exact API endpoint, headers, payload structure, and a critical correction for the frontend instruction display.

---

### 1. **Exact POST API Endpoint**
* **Endpoint URL:** `POST /api/webhooks/leads`
* **Backend File Path:** `app/api/webhooks/leads/route.ts`

---

### 2. **Authentication Headers**
The backend authenticates via the account's webhook secret.
* **Preferred Header:** `Authorization: Bearer <webhook_secret>`
* **Fallback Header:** `x-webhook-secret: <webhook_secret>` (supported for legacy/transition support)

---

### 3. **Request Body Structure (JSON)**
The backend supports **both batch** (array of leads) and **single-lead** (flat object) structures.

#### **Structure A: Batch / List of Leads (As shown on the frontend)**
```json
{
  "campaign_id": "YOUR_CAMPAIGN_UUID",
  "leads": [
    {
      "phone_number": "+919105XXXXXX",
      "customer_name": "John Doe",
      "store_name": "Optional Store Name"
    }
  ]
}
```

#### **Structure B: Single Lead (Flat Object)**
```json
{
  "campaign_id": "YOUR_CAMPAIGN_UUID",
  "phone_number": "+919105XXXXXX",
  "customer_name": "John Doe",
  "store_name": "Optional Store Name"
}
```

---

### 4. **Key Parameter Mapping**
The backend extracts and validates parameters dynamically with multiple fallbacks:
* **Phone** (validated & normalized): `phone_number` || `phone` || `mobile` (Must be a valid 10+ digit number).
* **Name** (required): `seller_name` || `name` || `customer_name`
* **Store Name** (optional): `store_name` || `business_name` (Defaults to `"Unknown Store"`)
* **Company** (optional): `company` || `company_name` || `store_name` || `business_name`
* **Store ID** (optional): `store_id`
* **Custom Variables:** Any other field provided in the JSON body is automatically preserved as a custom variable and mapped into the AI's agent variables for use during calls.

---

### ⚠️ **Discrepancy / Bug Found in the Frontend Dialog**
While the backend implementation is correct and supports the structure, I found a minor discrepancy in the frontend UI rendering.

If a user clicks the **"Copy cURL"** button on the UI, they receive the **correct** format. However, the text **displayed on screen** contains a **trailing comma** on the name field:

```typescript
// components/campaigns/CampaignWebhookDialog.tsx (Lines 123-125)
123:         "phone_number": "+919105XXXXXX",
124:         "customer_name": "John Doe",   // <--- Trailing comma here!
125:       }
```

Because Next.js uses strict `JSON.parse` under `req.json()` on the backend, copying the code directly from the screen will result in an **`Invalid JSON` (Status 400)** error. 

#### **Would you like me to quickly fix this trailing comma in `CampaignWebhookDialog.tsx` so that manually copied text from the screen is also 100% syntactically correct standard JSON?**