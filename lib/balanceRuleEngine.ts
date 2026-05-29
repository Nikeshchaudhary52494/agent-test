import type { BalanceAccountRuleState, BalanceRuleConfig, BalanceRuleAction } from "./types";

/**
 * Gate check before allowing balance usage / webhook deduction to continue processing.
 * Returns { allowed: false } if the user should be blocked immediately.
 */
export function evaluatePreUsageGate(
  state: BalanceAccountRuleState,
  restrictedUsed: number = 0
): { allowed: boolean; reason?: string } {
  if (state.status === "paused") {
    return { allowed: false, reason: "Account is paused" };
  }
  
  if (state.status === "inactive") {
    return { allowed: false, reason: "Account is inactive" };
  }
  
  if (!state.initial_restriction_active && state.remaining_balance <= 0) {
    return { allowed: false, reason: "Insufficient balance" };
  }
  
  if (state.initial_restriction_active && state.restricted_limit !== null) {
    if (restrictedUsed >= state.restricted_limit) {
      return { allowed: false, reason: "Restricted usage limit exceeded" };
    }
  }

  return { allowed: true };
}

/**
 * Evaluates rules after a call/usage has occurred and balance was deducted.
 * Handles dual-phase logic: Restriction phase vs Normal phase.
 */
export function evaluatePostUsageRules(
  state: BalanceAccountRuleState,
  config: BalanceRuleConfig,
  restrictedUsed: number = 0
): BalanceRuleAction {
  // CASE A: Restriction Active
  if (state.initial_restriction_active && state.restricted_limit !== null) {
    const remaining = state.restricted_limit - restrictedUsed;
    
    // 1. Check if we need to pause the account
    if (restrictedUsed >= state.restricted_limit) {
      return { type: "pause_account" };
    }
    
    // 2. Check if we need to alert (and haven't already sent it)
    if (remaining <= config.restricted_alert_threshold && !state.restricted_alert_sent) {
      return { type: "send_restricted_alert" };
    }
    
    // Crucial rule: DO NOT evaluate global rules during the restriction phase
    return { type: "none" };
  }

  // CASE B: Normal Phase
  // 1. Check if we need to deactivate the account completely
  if (state.remaining_balance <= 0) {
    return { type: "deactivate_account" };
  }
  
  // 2. Check if we need to send the global alert (and haven't already)
  if (state.remaining_balance <= config.global_alert_threshold && !state.global_alert_sent) {
    return { type: "send_global_alert" };
  }
  
  return { type: "none" };
}
