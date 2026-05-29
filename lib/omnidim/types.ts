/**
 * Omnidimension API — Call Log response types
 * Based on the agent config structure and standard call-log API shape.
 * Server-side only — never imported in client components.
 */

export interface OmnidimExtractedVariable {
  key: string;
  value: string | null;
}

/** extracted_variables can come as an object map OR an array depending on agent config */
export type OmnidimExtractedVariables =
  | Record<string, unknown>        // { "Customer Name": "Heena Arora", ... }
  | OmnidimExtractedVariable[];    // [{ key: "Customer Name", value: "Heena Arora" }]

export interface OmnidimPostCallConfig {
  include_summary: boolean;
  include_full_conversation: boolean;
  include_sentiment: boolean;
  include_extracted_info: boolean;
  extracted_variables: OmnidimExtractedVariables;
}

export interface OmnidimCallLog {
  /** Unique call identifier — used as idempotency key */
  id: number | string;
  call_id?: string;

  /** Agent / bot info */
  agent_id?: number;
  agent_name?: string;
  bot_name?: string;                       // "Turno - Lead qualification - v2"

  /** Timestamps */
  time_of_call?: string;                   // "03/31/2026 07:53:35" — primary
  start_time?: string;
  end_time?: string;
  created_at?: string;
  updated_at?: string;

  /** Duration */
  call_duration?: string;                  // "2.00:54.00" (string format)
  call_duration_in_seconds?: number;       // 54 — preferred numeric form
  call_duration_in_minutes?: number;
  duration?: number;
  duration_seconds?: number;

  /** Phone numbers */
  phone_number?: string;
  to_number?: string;                      // lead's number
  from_number?: string;                    // caller's number
  user_name?: string;                      // "Heena Arora" — contact name

  /** Direction: outbound | inbound */
  call_direction?: string;

  /** Status */
  status?: string;
  call_status?: string;                    // "completed"

  /** Recording */
  recording_url?: string;
  internal_recording_url?: string;

  /** Transcript */
  transcript?: string;
  full_conversation?: string;
  call_conversation?: string;              // primary transcript field

  /** Summary / sentiment */
  summary?: string;
  call_summary?: string;
  sentiment_score?: string;                // "Neutral"
  sentiment_analysis_details?: string;    // human-readable summary
  sentiment?: string;
  call_sentiment?: string;

  /** Cost & metrics */
  call_cost?: number;
  aggregated_estimated_cost?: number;
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;

  /** Structured data */
  extracted_info?: Record<string, unknown>;
  extracted_variables?: OmnidimExtractedVariables;   // object OR array

  /** Post-call webhooks/integrations */
  post_call_actions?: Record<string, unknown>;

  /** Interaction-level data */
  interactions?: unknown[];

  /** Any other fields from the API response */
  [key: string]: unknown;
}

export interface OmnidimCallLogsResponse {
  data?: OmnidimCallLog[];
  results?: OmnidimCallLog[];
  calls?: OmnidimCallLog[];
  total?: number;
  total_count?: number;
  page?: number;
  page_size?: number;
  /** Sometimes the entire list is returned at the top level */
  [key: string]: unknown;
}

export interface OmnidimPhoneNumber {
  id: number | string;
  name?: string;
  phone_number?: string;
  user_id?: number;
  user_name?: string;
  can_message?: boolean;
  purchase_date?: string;
  active_bot_id?: number | false | null;
  location?: string;
  number_provider?: string;
  number_source?: string;
  is_manually_imported?: boolean;
  telephony_did_id?: number | null;
  expiry_date?: string;
  [key: string]: unknown;
}

export interface OmnidimPhoneNumbersResponse {
  success?: boolean;
  phone_numbers?: OmnidimPhoneNumber[];
  data?: OmnidimPhoneNumber[];
  results?: OmnidimPhoneNumber[];
  total?: number;
  page?: number;
  page_size?: number;
  [key: string]: unknown;
}

export interface OmnidimBulkContact {
  phone_number: string;
  internal_lead_id: string;
  [key: string]: string | number | boolean | null | undefined;
}

export interface OmnidimCreateAgentRequest {
  name: string;
  welcome_message?: string;
  context_breakdown: { title: string; body: string; is_enabled?: boolean }[];
  transcriber?: {
    provider: string;
    model: string;
    silence_timeout_ms?: number;
  };
  model?: {
    model: string;
    temperature?: number;
  };
  voice?: {
    provider: string;
    voice_id: string;
    speed?: number;
    model?: string;
  };
  web_search?: {
    provider: string;
  };
  post_call_actions?: {
    email?: {
      recipients: string[];
      extracted_variables: { key: string; prompt: string }[];
    };
    webhook?: {
      enabled?: boolean;
      url: string;
      include?: string[];
      extracted_variables: { key: string; prompt: string }[];
    };
  };
  transfer?: {
    transfer_options: {
      number: string;
      type: string;
      transfer_condition: string;
      transfer_message: string;
    }[];
  };
  end_call?: {
    condition: string;
    message: string;
  };
  background_track?: {
    volume: number;
  };
  languages?: string[];
}

export interface OmnidimUpdateAgentRequest extends Partial<OmnidimCreateAgentRequest> {
  [key: string]: unknown;
}

export interface OmnidimAgent {
  id: number | string;
  name: string;
  welcome_message?: string;
  instructions?: string;
  language?: string;
  voice_id?: string;
  [key: string]: unknown;
}

export interface OmnidimBulkCallRequest {
  name: string;
  agent_id: number;
  phone_number_id: number;
  contact_list: OmnidimBulkContact[];
  concurrent_call_limit: number;
  is_scheduled: boolean;
  scheduled_datetime?: string;
  timezone?: string;
  enabled_reschedule_call: boolean;
  retry_config: {
    auto_retry: boolean;
    auto_retry_schedule: "immediately" | "next_day" | "scheduled_time";
    retry_schedule_days?: number;
    retry_schedule_hours?: number;
    retry_limit: number;
  };
  is_dynamic?: boolean;
  is_webhook?: boolean;
  campaign_type?: string;
  type?: string;
  is_api_driven?: boolean;
  is_dynamic_campaign?: boolean;
}

export interface OmnidimBulkCallResponse {
  id: number;
  status: string;
  is_scheduled: boolean;
  current_status: "in_progress" | "scheduled" | "completed" | "failed" | "paused" | "archived";
}
