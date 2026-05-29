# Lead Status Architecture Documentation

## Lead Status Definitions & Usage


### 1. queued

#### Database Schema (Definition)

- init_schema.sql (Line 30)
  - Created in the initial `lead_status` PostgreSQL enum definition.

- add_bulk_campaigns.sql (Line 62)
  - Configured as the default column value when a record is inserted into `campaign_leads`.

#### Application Code (Usage)

- webhooks/leads/route.ts (Line 297)
  - Set when bulk-inserting newly ingested webhook/API leads into the `campaign_leads` table.



### 2. calling

#### Database Schema (Definition)

- init_schema.sql (Line 32)
  - Defined as a valid state in the `lead_status` enum.

#### Application Code (Usage)

- services/leadCallTrigger.ts (Line 201)
  - Updated immediately after successfully pushing a contact to the carrier (Omnidim API).

- webhooks/omnidim/route.ts (Line 110)
  - Mapped inside `EVENT_TO_LEAD_STATUS` to transition the status on receiving a `call_started` event from the carrier webhook.



### 3. retry_pending

#### Database Schema (Definition)

- add_retry_pending_to_lead_status.sql (Line 3)
  - Appended to the PostgreSQL `lead_status` enum via migration.

#### Application Code (Usage)

- services/leadCallTrigger.ts (Line 228)
  - Updates `campaign_leads` to `retry_pending` if the API call to trigger a dial attempt crashes or fails, provided the contact has been retried less than 3 times.

- cron/drain-leads/route.ts (Line 39)
  - The drain cron filters for leads that are in either `queued` or `retry_pending` status so it can retry them.



### 4. retry_scheduled

#### Database Schema (Definition)

- add_retry_statuses.sql (Line 5)
  - Appended to `lead_status` via migration.

#### Application Code (Usage)

- webhooks/omnidim/route.ts (Lines 113-115)
  - Maps incoming carrier events like `no_answer`, `voicemail`, and `retry_scheduled` to this status if the campaign allows retries and the limit hasn't been met yet.



### 5. needs_retry

#### Database Schema (Definition)

- add_retry_statuses.sql (Line 6)
  - Appended to `lead_status` via migration.

#### Application Code (Usage)

- webhooks/omnidim/route.ts (Line 526)
  - Sets `needs_retry` if a completed call event is received but the actual talk duration was under 40 seconds.



### 6. completed

#### Database Schema (Definition)

- init_schema.sql (Line 33)
  - Defined in initial schema.

#### Application Code (Usage)

- webhooks/omnidim/route.ts (Line 111)
  - Maps the successful `call_completed` callback from the carrier.



### 7. failed

#### Database Schema (Definition)

- init_schema.sql (Line 34)
  - Defined in initial schema.

#### Application Code (Usage)

- services/leadCallTrigger.ts (Line 246)
  - Updates to `failed` if the initial API trigger fails and all retry limits are exhausted.

- webhooks/omnidim/route.ts (Line 112)
  - Maps the carrier `call_failed` event directly.



### 8. no_answer

#### Database Schema (Definition)

- add_final_retry_statuses.sql (Line 4)
  - Added to support final outcomes of retried calls.

#### Application Code (Usage)

- webhooks/omnidim/route.ts (Line 573)
  - Finalizes the record as `no_answer` when retries are exhausted.



### 9. voicemail

#### Database Schema (Definition)

- add_final_retry_statuses.sql (Line 5)
  - Added to support final outcomes of retried calls.

#### Application Code (Usage)

- webhooks/omnidim/route.ts (Line 114)
  - Maps the `voicemail` event from the carrier and finalizes when retries are exhausted.



# Status Persistence Architecture


## 1. campaign_leads Table

Tracks the current outbound calling state of the lead for a specific campaign.

### Statuses Stored

- queued
- calling
- retry_pending
- retry_scheduled
- needs_retry
- completed
- failed
- no_answer
- voicemail

### Purpose

- Used by the campaign dashboard for real-time campaign progress tracking.
- Represents the latest status of the lead within a campaign.



## 2. lead_activities Table

Tracks all historical call attempts and events.

### Statuses Stored in `status` Column

- queued
- calling
- retry_scheduled
- needs_retry
- completed
- failed
- no_answer
- voicemail

### Additional Fields

#### outcome Column

Stores AI-evaluated conversation intent:

- interested
- not_interested

#### metadata JSON Column

Stores extracted business outcomes such as:

- callback_requested
- callback_time
- disqualification_reason

### Purpose

- Preserves historical call logs.
- Powers the activity history timeline in lead details.



## 3. leads Table (Master Table)

Tracks the system-wide status of the contact.

### Statuses Stored

- pending
- calling
- completed
- failed
- retry_scheduled
- needs_retry
- no_answer
- voicemail

### Purpose

- Maintains the latest overall lead status across the platform.



# Webhook Status Update Flow

File:
- omnidim/route.ts

### Updates Performed

- `campaign_leads`
  - Updated with `newCampaignLeadStatus`
  - Lines 595-601

- `lead_activities`
  - Updated with `finalActivityStatus`
  - Lines 754-757

- `leads`
  - Updated with `newLeadStatus`
  - Lines 771-775