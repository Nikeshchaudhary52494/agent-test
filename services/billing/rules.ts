import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Computes how many credits have been used by this organization
 * since their initial restricted phase began.
 *
 * Reads from the `calls` table instead of the deprecated `lead_activities`.
 */
export async function getOrganizationRestrictedUsed(
    supabase: SupabaseClient,
    organization_id: string,
    restriction_started_at: string
): Promise<number> {
    const { data, error } = await supabase
        .from("calls")
        .select(`
            credits_used,
            campaign_leads!inner(
                campaigns!inner(
                    workspaces!inner(organization_id)
                )
            )
        `)
        .eq("campaign_leads.campaigns.workspaces.organization_id", organization_id)
        .gte("created_at", restriction_started_at);

    if (error) {
        console.error("Error computing restricted used:", error.message);
        return 0;
    }

    return (data ?? []).reduce((acc, row) => acc + (Number(row.credits_used) || 0), 0);
}

import type { BalanceAccountRuleState as CreditAccountRuleState, BalanceRuleConfig as CreditRuleConfig, BalanceRuleAction as CreditRuleAction } from "@/lib/types";

/**
 * Evaluates if a call should be allowed to start.
 */
export function evaluatePreUsageGate(
    state: CreditAccountRuleState,
    restrictedUsed: number
): { allowed: boolean; reason?: string } {
    if (state.status !== "active") {
        return { allowed: false, reason: `Account status is ${state.status}` };
    }

    if (state.remaining_balance <= 0) {
        return { allowed: false, reason: "Insufficient credits" };
    }

    if (state.initial_restriction_active) {
        const limit = state.restricted_limit ?? 2000;
        if (restrictedUsed >= limit) {
            return { allowed: false, reason: `Restricted limit of ${limit} reached` };
        }
    }

    return { allowed: true };
}

/**
 * Evaluates what actions should be taken after a call finishes.
 */
export function evaluatePostUsageRules(
    state: CreditAccountRuleState,
    config: CreditRuleConfig,
    restrictedUsed: number
): CreditRuleAction {
    const remaining = state.remaining_balance;

    // 1. Critical exhaustion -> Deactivate
    if (remaining <= -50) {
        return { type: "deactivate_account" };
    }

    // 2. Depletion -> Pause
    if (remaining <= 0) {
        return { type: "pause_account" };
    }

    // 3. Restriction limit -> Send alert
    if (state.initial_restriction_active && !state.restricted_alert_sent) {
        const threshold = config.restricted_alert_threshold ?? 500;
        const limit = state.restricted_limit ?? 2000;
        if ((limit - restrictedUsed) <= threshold) {
            return { type: "send_restricted_alert" };
        }
    }

    // 4. Global low credit -> Send alert
    if (!state.global_alert_sent) {
        const threshold = config.global_alert_threshold ?? 500;
        if (remaining <= threshold) {
            return { type: "send_global_alert" };
        }
    }

    return { type: "none" };
}
