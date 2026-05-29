/* ─────────────── Layout / Nav ─────────────── */
export type NavItem = {
  title: string;
  href: string;
  icon: string;
};

/* ─────────────── Status System ─────────────── */
export type StepStatus =
  | "queued"
  | "calling"
  | "completed"
  | "failed"
  | "skipped"
  | "pending"
  | "no_answer"
  | "voicemail"
  | "needs_retry"
  | "retry_scheduled";

export type FilterKey = "All" | "queued" | "completed" | "failed" | "pending" | "calling" | "no_answer" | "voicemail" | "needs_retry" | "retry_scheduled";

export const OUTCOME_VALUES = [
  "interested",
  "not_interested",
  "completed",
  "no_answer",
  "voicemail",
  "failed",
  "low_interaction",
] as const;
export type CallOutcome = (typeof OUTCOME_VALUES)[number];

export interface CallInsights {
  summary: string;
  key_points: string[];
  intent: "High" | "Medium" | "Low";
  sentiment: "Positive" | "Neutral" | "Negative";
  objections: string[];
  qualification_signals: string[];
}

export interface CallInsightsResult {
  insights: CallInsights;
  outcome: CallOutcome;
  insights_raw: string;
}

export interface NextStepsResult {
  next_steps: string[];
}

/* ─────────────── Lead Job ────────────────── */
export type TabId = "call" | "steps" | "meta" | "profile" | "performance";

export interface LeadStepDetail {
  status: StepStatus;
  timestamp?: string;
  error?: string;
}

export interface CallStepDetail extends LeadStepDetail {
  duration?: string;
  callCost?: string;
  balanceUsed?: string;
  transcript?: string;
  recordingUrl?: string;
  /**
   * Optional provider-specific turn data (e.g. Omnidim interactions[]),
   * used only for enriching transcript UI (timestamps per message).
   */
  transcriptInteractions?: unknown[];
  outcome?: CallOutcome;
  insights?: CallInsights;
  next_steps?: string[];
  hasExtractionConfig?: boolean;
  hasAdvancedExtraction?: boolean;
  hasAgentPerformance?: boolean;
  hangup_source?: string | null;
  low_interaction?: boolean;
}

export interface LeadJob {
  id: string;
  name: string;
  phone: string;
  storeName?: string;
  source: string;
  agentId?: string;
  agentLabel?: string;
  lastUpdated: string;
  call: CallStepDetail;
  crm: LeadStepDetail;
  whatsapp: LeadStepDetail;
  email: LeadStepDetail;
  rawMetadata: Record<string, unknown>;
  extraction_config?: { name: string; description: string }[];
  extracted_fields?: Record<string, unknown>;
  advanced_extracted_data?: Record<string, unknown>;
}

/* ─────────────── API Row Shapes ─────────────── */
export type LeadActivityRow = {
  id: string;
  status: StepStatus | null;
  omnidim_call_id: string | null;
  started_at: string | null;
  created_at: string;
  duration_seconds: number | null;
  outcome: CallOutcome | null;
  transcript: string | null;
  error: string | null;
  metadata: Record<string, unknown> | null;
  recording_url: string | null;
  amount_deducted: number | null;
  leads: {
    id: string;
    agent_name: string | null;
    notes: string | null;
    campaign_leads: Array<{ 
      variables: Record<string, unknown> | null,
      campaigns: { campaign_type: string } | null
    }> | null;
    contacts: {
      id: string;
      full_name: string | null;
      phone: string | null;
      sources: string[] | null;
    };
  };
};

/* ─────────────── Analytics / Dashboard ─────── */
export interface AnalyticsStat {
  title: string;
  value: string;
  change: string;
  changeType: "positive" | "negative" | "neutral";
  icon: string;
  sub?: string;
}

export interface FunnelStepData {
  label: string;
  count: number;
  dropOff?: number;
  icon: string;
  color: string;
  bg: string;
}

export interface IntegrationStats {
  name: string;
  icon: string;
  attempts: number;
  successes: number;
  failures: number;
  color: string;
  bg: string;
}

export interface CallOutcomeSegment {
  label: string;
  count: number;
  color: string; // hex for SVG
  tailwindBg: string; // tailwind class for legend dot
}

/* ─────────────── Analytics API ─────────────── */
export interface AnalyticsSummary {
  total_leads: number;
  calls_made: number;
  completed_calls: number;
  failed_calls: number;
  needs_retry: number;
  completion_rate: number;
  avg_duration_seconds: number;
  total_duration_seconds: number;
  interested_calls: number;
}

export interface AnalyticsOutcome {
  label: "Interested" | "Completed" | "No Answer" | "Failed" | "Voicemail";
  count: number;
}

export interface AnalyticsDaily {
  day: string;
  total_calls: number;
  completed_calls: number;
  failed_calls: number;
}

export interface AnalyticsRecentActivityItem {
  id: string;
  name: string;
  phone: string;
  status: StepStatus;
  last_updated: string;
}

export interface AnalyticsResponse {
  range: {
    from: string;
    to: string;
  };
  summary: AnalyticsSummary;
  outcomes: AnalyticsOutcome[];
  intents: Array<{ name: string; value: number }>;
  performance: Array<{ name: string; sentiments: number; objectiveHandling: number; scriptDeviation: number }>;
  daily: AnalyticsDaily[];
  recent_activity: AnalyticsRecentActivityItem[];
}

export type AgentOption = {
  id: string;
  name: string;
};

/* ─────────────── Phone Numbers (kept) ───────── */
export type PhoneNumber = {
  id: string;
  number: string;
  label: string;
  type: "Inbound" | "Outbound" | "Both";
  status: "Active" | "Inactive";
  assignedAgentIds: string[];
  assignedAgentLabels: string[];
  monthlyMinutes: number;
  healthScore?: number;
};

/* ─────────────── Integrations (kept) ───────── */
export type Integration = {
  id: string;
  name: string;
  description: string;
  category: string;
  connected: boolean;
  icon: string;
};

/* ─────────────── Credits & Billing ─────────── */
export type AccountStatus = "active" | "paused" | "inactive";

export type AccountBalanceSummary = {
  account_id: string;
  account_name: string;
  account_status: AccountStatus;
  committed_balance: number;
  purchased_balance: number;
  consumed_balance: number;
  remaining_balance: number;
  utilization_pct: number;
  latest_committed_amount: number | null;
  commitment_effective_at: string | null;
  purchase_count: number;
};

export type BalancePurchase = {
  id: string;
  account_id: string;
  amount: number;
  cumulative_total: number;
  notes: string | null;
  purchased_at: string;
  created_by: string | null;
  created_at: string;
};

export type BalanceCommitment = {
  id: string;
  account_id: string;
  amount: number;
  previous_amount: number;
  reason: string | null;
  effective_at: string;
  created_by: string | null;
  created_at: string;
};

export type BalanceLedgerEntry = {
  id: string;
  account_id: string;
  entry_type: "debit" | "credit";
  amount: number;
  balance_after: number;
  reference_type: string;
  reference_id: string; // uuid stored as string in TypeScript
  description: string | null;
  created_at: string;
};

export type OmnidimCallPayload = {
  id: number; // unique call ID from Omnidim (idempotency key)
  agent_id?: number; // the bot/agent that handled the call — used for account lookup
  call_status: string;
  call_duration_in_minutes: number;
  call_duration_in_seconds: number;
  call_cost: number;
  bot_name: string;
  from_number: string;
  to_number: string;
  time_of_call: string;
  total_tokens: number;
  total_tts_speaking_minutes: number;
  total_tts_speaking_seconds: number;
  model_name: string;
  transcript?: string;
  interactions?: unknown[];
  extracted_variables?: Record<string, any>;
  recording_url?: string | null;
  campaign_id?: string | number | null;
};

export type BalanceAnalyticsSummary = {
  committed_balance: number;
  purchased_balance: number;
  consumed_balance: number;
  remaining_balance: number;
  utilization_pct: number;
  avg_daily_balance_consumed: number;
  avg_daily_call_duration_seconds: number;
  total_calls_in_window: number;
  window_days: number;
};

export type DailyMetricPoint = {
  date: string; // YYYY-MM-DD
  balance_consumed: number;
  calls_count: number;
  total_duration_seconds: number;
  avg_duration_seconds: number;
};

export type TimeSeriesData = {
  daily: DailyMetricPoint[];
  from: string;
  to: string;
  total_balance_in_range: number;
  total_calls_in_range: number;
};

/* ─────────────── Balance Control Rules ──────── */
export type PurchasePhase = "none" | "partial" | "completed";

export type BalanceRuleConfig = {
  account_id: string;
  initial_usage_cap: number;
  restricted_alert_threshold: number;
  global_alert_threshold: number;
};

export type BalanceAccountRuleState = {
  id: string;
  status: AccountStatus;
  remaining_balance: number;
  initial_restriction_active: boolean;
  restricted_limit: number | null;
  restriction_started_at: string | null;
  restricted_alert_sent: boolean;
  global_alert_sent: boolean;
  purchase_phase: PurchasePhase;
  billing_rate: number;
};

export type BalanceRuleAction =
  | { type: "pause_account" }
  | { type: "deactivate_account" }
  | { type: "send_restricted_alert" }
  | { type: "send_global_alert" }
  | { type: "none" };

export type BalanceAlertType = "restricted_low_balance" | "global_low_balance";

export type BalanceEventType =
  | "account_paused"
  | "account_deactivated"
  | "restricted_alert_sent"
  | "global_alert_sent";
