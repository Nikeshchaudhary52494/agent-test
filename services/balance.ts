/**
 * lib/creditService.ts
 *
 * All credit-related business logic for the VoiceAI billing system.
 * Every function accepts an injected SupabaseClient so callers can pass
 * either the RLS-enforced client (user reads) or the service-role client
 * (admin writes / webhook processing).
 *
 * Server-side only — never import in client components.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  AccountBalanceSummary,
  BalancePurchase,
  BalanceCommitment,
  BalanceLedgerEntry,
  OmnidimCallPayload,
  AccountStatus,
  BalanceAccountRuleState,
  BalanceRuleConfig,
  BalanceRuleAction,
  BalanceEventType,
} from "@/lib/types";

import { evaluatePreUsageGate, evaluatePostUsageRules } from "@/lib/balanceRuleEngine";
import { triggerAlertWorkflow } from "./notifications/alertWorkflow";

// ─────────────────────────────────────────────────────────────────────────────
// Pricing Constants
// ─────────────────────────────────────────────────────────────────────────────
// Default fallback rate if not specified in the account
const DEFAULT_PLATFORM_PRICE_PER_MINUTE = 6.00;

// ─────────────────────────────────────────────────────────────────────────────
// recordBalancePurchase
// ─────────────────────────────────────────────────────────────────────────────

export async function recordBalancePurchase(
  supabase: SupabaseClient,
  params: {
    account_id: string;
    amount: number;
    notes?: string | null;
    created_by?: string | null;
    purchased_at?: string | null;
  }
): Promise<BalancePurchase> {
  const { account_id, amount, notes, created_by, purchased_at } = params;

  // Validate amount (allow negative for deductions/refunds)
  if (!amount || amount === 0) {
    throw new Error("Balance amount must be non-zero.");
  }

  // Fetch current account balances for cap validation
  const { data: account, error: accountErr } = await supabase
    .from("accounts")
    .select("purchased_balance, committed_balance")
    .eq("id", account_id)
    .single();

  if (accountErr || !account) {
    throw new Error(`Failed to fetch account: ${accountErr?.message ?? "not found"}`);
  }

  const projectedTotal = Number(account.purchased_balance) + amount;
  if (projectedTotal > Number(account.committed_balance)) {
    throw new Error(
      `Purchase of ${amount} would exceed committed cap of ${account.committed_balance}. ` +
        `Already purchased: ${account.purchased_balance}.`
    );
  }

  // Insert the purchase row
  const { data: purchase, error: insertErr } = await supabase
    .from("balance_purchases")
    .insert({
      account_id,
      amount,
      cumulative_total: projectedTotal,
      notes: notes ?? null,
      created_by: created_by ?? null,
      purchased_at: purchased_at ?? new Date().toISOString(),
    })
    .select()
    .single();

  if (insertErr || !purchase) {
    throw new Error(`Failed to record purchase: ${insertErr?.message}`);
  }

  return purchase as BalancePurchase;
}

// ─────────────────────────────────────────────────────────────────────────────
// recordBalanceCommitment
// ─────────────────────────────────────────────────────────────────────────────

export async function recordBalanceCommitment(
  supabase: SupabaseClient,
  params: {
    account_id: string;
    amount: number;
    reason?: string | null;
    created_by?: string | null;
    effective_at?: string | null;
  }
): Promise<BalanceCommitment> {
  const { account_id, amount, reason, created_by, effective_at } = params;

  if (!amount || amount <= 0) {
    throw new Error("Committed amount must be greater than 0.");
  }

  // Fetch current account state
  const { data: account, error: accountErr } = await supabase
    .from("accounts")
    .select("purchased_balance, committed_balance")
    .eq("id", account_id)
    .single();

  if (accountErr || !account) {
    throw new Error(`Failed to fetch account: ${accountErr?.message ?? "not found"}`);
  }

  // Cannot lower committed cap below what has already been purchased
  if (amount < Number(account.purchased_balance)) {
    throw new Error(
      `New committed amount (${amount}) cannot be less than already-purchased balance (${account.purchased_balance}).`
    );
  }

  // Insert into balance_commitments
  const { data: commitment, error: insertErr } = await supabase
    .from("balance_commitments")
    .insert({
      account_id,
      amount,
      previous_amount: Number(account.committed_balance),
      reason: reason ?? null,
      created_by: created_by ?? null,
      effective_at: effective_at ?? new Date().toISOString(),
    })
    .select()
    .single();

  if (insertErr || !commitment) {
    throw new Error(`Failed to record commitment: ${insertErr?.message}`);
  }

  // Sync committed_balance on accounts directly
  await supabase
    .from("accounts")
    .update({ committed_balance: amount })
    .eq("id", account_id);

  return commitment as BalanceCommitment;
}

// ─────────────────────────────────────────────────────────────────────────────
// applyCallDeduction
// ─────────────────────────────────────────────────────────────────────────────

export async function applyCallDeduction(
  supabase: SupabaseClient,
  params: {
    account_id: string;
    omnidim_call: OmnidimCallPayload;
    lead_activity_id?: string | null;
    billing_rate?: number;
  }
): Promise<{ amount_deducted: number; activity_id: string } | null> {
  const { account_id, omnidim_call, lead_activity_id, billing_rate } = params;

  // Only process if call has ended (is terminal)
  const ongoingStatuses = ["ongoing", "in_progress", "calling", "queued", "pending"];
  const currentStatus = (omnidim_call.call_status || "").toLowerCase();
  
  if (ongoingStatuses.includes(currentStatus)) {
    return null;
  }

  let rate = billing_rate;

  if (rate === undefined) {
    // Resolve billing rate from account if not provided
    const { data: accountRate } = await supabase
      .from("accounts")
      .select("billing_rate")
      .eq("id", account_id)
      .single();

    rate = Number(accountRate?.billing_rate ?? DEFAULT_PLATFORM_PRICE_PER_MINUTE);
  }

  // Self-calculate cost based on duration
  const durationSeconds = omnidim_call.call_duration_in_seconds || 0;
  const amount_deducted = Math.round((durationSeconds / 60) * rate * 100) / 100;

  // ── Idempotency guard ──────────────────────────────────────────────────────
  // If a row for this omnidim_call_id already has amount_deducted set, skip.
  const { data: existingWithDeduction } = await supabase
    .from("lead_activities")
    .select("id, amount_deducted")
    .eq("account_id", account_id)
    .eq("omnidim_call_id", omnidim_call.id)
    .not("amount_deducted", "is", null)
    .maybeSingle();

  if (existingWithDeduction) {
    // Already processed — return null to signal the webhook to skip metrics update
    return null;
  }

  let resolved_activity_id = lead_activity_id;

  // 1. If no explicit activity ID, find it by omnidim_call_id
  if (!resolved_activity_id) {
    const { data: found } = await supabase
      .from("lead_activities")
      .select("id")
      .eq("account_id", account_id)
      .eq("omnidim_call_id", omnidim_call.id)
      .maybeSingle();

    if (!found) return null;
    resolved_activity_id = found.id;
  }

  // 2. Fetch existing metadata to merge
  const { data: existing } = await supabase
    .from("lead_activities")
    .select("metadata")
    .eq("id", resolved_activity_id)
    .single();

  const mergedMetadata = {
    ...(existing?.metadata ?? {}),
    omnidim_call_id: omnidim_call.id,
    omnidim_agent_id: String(omnidim_call.agent_id),
    bot_name: omnidim_call.bot_name,
    from_number: omnidim_call.from_number,
    to_number: omnidim_call.to_number,
    time_of_call: omnidim_call.time_of_call,
    total_tokens: omnidim_call.total_tokens,
    total_tts_speaking_minutes: omnidim_call.total_tts_speaking_minutes,
    total_tts_speaking_seconds: omnidim_call.total_tts_speaking_seconds,
    model_name: omnidim_call.model_name,
    call_cost: amount_deducted,
    omnidim_extracted_variables: omnidim_call.extracted_variables ?? {},
  };

  // 3. Final cost determination for test calls
  // 3. Final cost determination
  const final_amount_deducted = amount_deducted;

  const updatePayload = {
    amount_deducted: final_amount_deducted,
    call_cost: final_amount_deducted,
    ended_at: new Date().toISOString(),
    metadata: mergedMetadata,
  };

  console.log("[balance/applyCallDeduction] updating activity", resolved_activity_id, JSON.stringify(updatePayload, null, 2));

  const { data: updated, error: updateErr } = await supabase
    .from("lead_activities")
    .update(updatePayload)
    .eq("id", resolved_activity_id)
    .eq("account_id", account_id)
    .select("id")
    .single();

  if (updateErr || !updated) {
    throw new Error(`Failed to update lead activity ${resolved_activity_id}: ${updateErr?.message}`);
  }

  const activity_id = updated.id;

  return { amount_deducted: final_amount_deducted, activity_id };
}

// ─────────────────────────────────────────────────────────────────────────────
// getAccountBalanceSummary
// ─────────────────────────────────────────────────────────────────────────────

export async function getAccountBalanceSummary(
  supabase: SupabaseClient,
  account_id: string
): Promise<AccountBalanceSummary> {
  const { data, error } = await supabase
    .from("account_balance_summary")
    .select("*")
    .eq("account_id", account_id)
    .single();

  if (error || !data) {
    throw new Error(`Failed to fetch balance summary: ${error?.message ?? "not found"}`);
  }

  return data as AccountBalanceSummary;
}

// ─────────────────────────────────────────────────────────────────────────────
// getBalancePurchaseHistory
// ─────────────────────────────────────────────────────────────────────────────

export async function getBalancePurchaseHistory(
  supabase: SupabaseClient,
  account_id: string,
  limit = 50
): Promise<BalancePurchase[]> {
  const { data, error } = await supabase
    .from("balance_purchases")
    .select("*")
    .eq("account_id", account_id)
    .order("purchased_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to fetch purchase history: ${error.message}`);
  }

  return (data ?? []) as BalancePurchase[];
}

// ─────────────────────────────────────────────────────────────────────────────
// getBalanceCommitmentHistory
// ─────────────────────────────────────────────────────────────────────────────

export async function getBalanceCommitmentHistory(
  supabase: SupabaseClient,
  account_id: string
): Promise<BalanceCommitment[]> {
  const { data, error } = await supabase
    .from("balance_commitments")
    .select("*")
    .eq("account_id", account_id)
    .order("effective_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch commitment history: ${error.message}`);
  }

  return (data ?? []) as BalanceCommitment[];
}

// ─────────────────────────────────────────────────────────────────────────────
// getBalanceLedger
// ─────────────────────────────────────────────────────────────────────────────

export async function getBalanceLedger(
  supabase: SupabaseClient,
  account_id: string,
  filters: {
    entry_type?: "debit" | "credit";
    from?: string;
    to?: string;
    limit?: number;
  } = {}
): Promise<BalanceLedgerEntry[]> {
  const { entry_type, from, to, limit = 100 } = filters;

  let query = supabase
    .from("balance_ledger")
    .select("*")
    .eq("account_id", account_id)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (entry_type) {
    query = query.eq("entry_type", entry_type);
  }
  if (from) {
    query = query.gte("created_at", from);
  }
  if (to) {
    query = query.lte("created_at", to);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch balance ledger: ${error.message}`);
  }

  return (data ?? []) as BalanceLedgerEntry[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Rule Engine Orchestration & Helpers
// ─────────────────────────────────────────────────────────────────────────────

export async function getRestrictedUsed(
  supabase: SupabaseClient,
  account_id: string
): Promise<number> {
  // Get the timestamp from account
  const { data: account, error: accErr } = await supabase
    .from("accounts")
    .select("restriction_started_at")
    .eq("id", account_id)
    .single();

  if (accErr || !account || !account.restriction_started_at) {
    return 0; // If no timestamp, essentially 0
  }

  // Sum all applied deductions since then
  const { data, error } = await supabase
    .from("lead_activities")
    .select("amount_deducted")
    .eq("account_id", account_id)
    .gte("created_at", account.restriction_started_at);

  if (error) {
    console.error("Error computing restricted used:", error.message);
    return 0;
  }

  return data.reduce((acc, row) => acc + (Number(row.amount_deducted) || 0), 0);
}

// triggerAlertWorkflow imported from @/services/notifications/alertWorkflow

export async function applyCallDeductionWithRules(
  supabase: SupabaseClient,
  params: {
    account_id: string;
    omnidim_call: OmnidimCallPayload;
    lead_activity_id?: string | null;
  }
): Promise<{ amount_deducted: number; activity_id: string } | null> {
  // 1. Load context
  const { data: accountData, error: accountErr } = await supabase
    .from("accounts")
    .select("*")
    .eq("id", params.account_id)
    .single();
    
  if (accountErr || !accountData) {
    throw new Error("Account not found");
  }

  const { data: configData } = await supabase
    .from("balance_rule_config")
    .select("*")
    .eq("account_id", params.account_id)
    .single();
    
  // use defaults if config is missing (will be populated on creation)
  const config = (configData as BalanceRuleConfig) || {
    account_id: params.account_id,
    initial_usage_cap: 2000,
    restricted_alert_threshold: 500,
    global_alert_threshold: 500,
  };

  const preState = accountData as BalanceAccountRuleState;
  
  // 2. Pre-Usage Gate
  let restrictedUsedBeforeCall = 0;
  if (preState.initial_restriction_active) {
    restrictedUsedBeforeCall = await getRestrictedUsed(supabase, params.account_id);
  }

  const gateResult = evaluatePreUsageGate(preState, restrictedUsedBeforeCall);
  if (!gateResult.allowed) {
    console.warn(`[RuleEngine] Call blocked for ${params.account_id}: ${gateResult.reason}`);
    // You may decide to throw here or return null. Returning null mimics idempotency bypass.
    return null;
  }

  // 3. Apply standard deduction
  const deductionResult = await applyCallDeduction(supabase, {
    ...params,
    billing_rate: Number(accountData.billing_rate ?? DEFAULT_PLATFORM_PRICE_PER_MINUTE)
  });
  if (!deductionResult) {
    return null; // was idempotent
  }

  // 4. Reload state post-deduction
  const { data: postAccountData } = await supabase
    .from("accounts")
    .select("*")
    .eq("id", params.account_id)
    .single();
  const postState = postAccountData as BalanceAccountRuleState;

  // 5. Compute restricted usage if active
  let restrictedUsedAfterCall = 0;
  if (postState.initial_restriction_active) {
    restrictedUsedAfterCall = await getRestrictedUsed(supabase, params.account_id);
  }

  // 6. Evaluate rules
  const action = evaluatePostUsageRules(postState, config, restrictedUsedAfterCall);

  // 7. Execute Actions
  // We execute flag updates and inserts without returning early.
  const updates: Partial<BalanceAccountRuleState> = {};
  let eventTypeToLog: BalanceEventType | null = null;
  
  if (action.type === "pause_account") {
    updates.status = "paused";
    eventTypeToLog = "account_paused";
    
  } else if (action.type === "deactivate_account") {
    updates.status = "inactive";
    eventTypeToLog = "account_deactivated";
    
  } else if (action.type === "send_restricted_alert") {
    updates.restricted_alert_sent = true;
    eventTypeToLog = "restricted_alert_sent";
    await triggerAlertWorkflow(params.account_id, "restricted_low_balance", { 
      restrictedUsed: restrictedUsedAfterCall, limit: postState.restricted_limit 
    });
    
  } else if (action.type === "send_global_alert") {
    updates.global_alert_sent = true;
    eventTypeToLog = "global_alert_sent";
    await triggerAlertWorkflow(params.account_id, "global_low_balance", { remaining: postState.remaining_balance });
  }

  if (Object.keys(updates).length > 0) {
    await supabase.from("accounts").update(updates).eq("id", params.account_id);
  }

  if (eventTypeToLog) {
    await supabase.from("balance_events").insert({
      account_id: params.account_id,
      event_type: eventTypeToLog,
      payload: { action, restrictedUsed: restrictedUsedAfterCall }
    });
  }

  return deductionResult;
}

// ─────────────────────────────────────────────────────────────────────────────
// Payment Lifecycle Helpers
// ─────────────────────────────────────────────────────────────────────────────

export async function activatePartialPayment(
  supabase: SupabaseClient,
  params: {
    account_id: string;
    amount: number;
    notes?: string | null;
  }
) {
  // Must be in "none" state
  const { data: account } = await supabase.from("accounts").select("purchase_phase").eq("id", params.account_id).single();
  if (account?.purchase_phase !== 'none') {
    throw new Error("Account is already in a payment phase.");
  }

  const record = await recordBalancePurchase(supabase, params);

  const { data: config } = await supabase.from("balance_rule_config").select("initial_usage_cap").eq("account_id", params.account_id).maybeSingle();
  const cap = config?.initial_usage_cap ?? 2000;

  await supabase.from("accounts").update({
    initial_restriction_active: true,
    restricted_limit: cap,
    restriction_started_at: new Date().toISOString(),
    purchase_phase: 'partial',
    status: 'active',
    restricted_alert_sent: false,
    global_alert_sent: false,
  }).eq("id", params.account_id);

  return record;
}

export async function completePayment(
  supabase: SupabaseClient,
  params: {
    account_id: string;
    amount: number;
    notes?: string | null;
  }
) {
  // Must be in "partial" phase
  const { data: account } = await supabase.from("accounts").select("purchase_phase").eq("id", params.account_id).single();
  if (account?.purchase_phase !== 'partial') {
    throw new Error("Account is not in a partial payment phase.");
  }

  const record = await recordBalancePurchase(supabase, params);

  await supabase.from("accounts").update({
    initial_restriction_active: false,
    purchase_phase: 'completed',
    status: 'active'
  }).eq("id", params.account_id);

  return record;
}

export async function applyTopUp(
  supabase: SupabaseClient,
  params: {
    account_id: string;
    amount: number;
    notes?: string | null;
  }
) {
  // Must be partial or completed
  const { data: account } = await supabase.from("accounts").select("purchase_phase, status").eq("id", params.account_id).single();
  if (!account || account.purchase_phase === 'none') {
    throw new Error("Account must have completed a commitment prior to topup.");
  }

  const record = await recordBalancePurchase(supabase, params);

  const updates: any = { global_alert_sent: false };
  if (account.status === 'inactive') {
    updates.status = 'active';
  }

  await supabase.from("accounts").update(updates).eq("id", params.account_id);

  return record;
}
