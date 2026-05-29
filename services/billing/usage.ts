import type { SupabaseClient } from "@supabase/supabase-js";
import { getOrganizationRestrictedUsed, evaluatePreUsageGate, evaluatePostUsageRules } from "./rules";
import { computeCreditsUsed, computeCallCostInr } from "./constants";
import type { 
    BalanceAccountRuleState as OrgCreditRuleState, 
    BalanceAccountRuleState as CreditAccountRuleState, 
    BalanceRuleConfig as OrgCreditRuleConfig, 
    BalanceRuleConfig as CreditRuleConfig, 
    BalanceEventType as CreditEventType 
} from "@/lib/types";

async function triggerAlertWorkflow(organization_id: string, type: string, metadata: any) {
    // Stub for missing notification service
    console.log(`[billing/alert] Alert ${type} triggered for org ${organization_id}`, metadata);
}

/**
 * deductCallCredits
 *
 * 1. Checks pre-usage gates (is account active? credits available?)
 * 2. Deducts call credits from the organization's balance using atomic RPC
 * 3. Checks post-usage rules (should account be paused? alert sent?)
 * 4. Takes necessary rule actions (updates status, triggers alerts)
 *
 * Targets the current schema: organizations, calls, organization_credit_events.
 */
export async function deductCallCredits(
    supabase: SupabaseClient,
    params: {
        call_id: string;
        campaign_lead_id?: string;
        agent_id?: string;
        duration_seconds: number;
    }
): Promise<{ credits_used: number } | null> {
    const { call_id, campaign_lead_id, agent_id, duration_seconds } = params;

    // 1. Idempotency: if credits_used already set on this call row, skip
    const { data: existing } = await supabase
        .from("calls")
        .select("credits_used, agent_id")
        .eq("id", call_id)
        .maybeSingle();

    if (existing?.credits_used !== null && existing?.credits_used !== undefined) {
        console.log(`[billing/usage] Call ${call_id} already billed. Skipping.`);
        return null;
    }

    // 2. Resolve organization
    let organization_id: string | null = null;
    const resolvedAgentId = agent_id || existing?.agent_id;

    if (campaign_lead_id) {
        // Resolve via: campaign_lead → campaign → workspace → org
        const { data: chain } = await supabase
            .from("campaign_leads")
            .select("campaigns(workspace_id, workspaces(organization_id))")
            .eq("id", campaign_lead_id)
            .maybeSingle();
        
        const campaign = Array.isArray(chain?.campaigns) ? chain.campaigns[0] : (chain?.campaigns as any);
        const workspace = Array.isArray(campaign?.workspaces) ? campaign.workspaces[0] : (campaign?.workspaces as any);
        organization_id = workspace?.organization_id ?? null;
    } 
    
    if (!organization_id && resolvedAgentId) {
        // Fallback: Resolve via: agent → workspace → org
        const { data: agentChain } = await supabase
            .from("agents")
            .select("workspaces(organization_id)")
            .eq("id", resolvedAgentId)
            .maybeSingle();
        
        const workspace = Array.isArray(agentChain?.workspaces) ? agentChain.workspaces[0] : (agentChain?.workspaces as any);
        organization_id = workspace?.organization_id ?? null;
    }

    if (!organization_id) {
        console.warn(`[billing/usage] Cannot resolve org for call ${call_id} (lead: ${campaign_lead_id}, agent: ${resolvedAgentId})`);
        return null;
    }

    // 3. Load Org State & Config
    const { data: orgData, error: orgErr } = await supabase
        .from("organizations")
        .select("*")
        .eq("id", organization_id)
        .single();

    if (orgErr || !orgData) {
        throw new Error(`[billing/usage] Organization ${organization_id} not found.`);
    }

    // Use default thresholds if no specific config exists
    const config: CreditRuleConfig = {
        account_id: organization_id, // Alias for legacy engine
        initial_usage_cap: orgData.restricted_limit ?? 2000,
        restricted_alert_threshold: orgData.restricted_alert_threshold ?? 500,
        global_alert_threshold: orgData.global_alert_threshold ?? 500,
    };

    // Alias state for legacy rule engine
    const preState: CreditAccountRuleState = {
        ...(orgData as OrgCreditRuleState),
        account_id: organization_id,
        remaining_balance: orgData.credits
    } as any;

    // 4. Pre-Usage Gate
    let restrictedUsedBeforeCall = 0;
    if (preState.initial_restriction_active && preState.restriction_started_at) {
        restrictedUsedBeforeCall = await getOrganizationRestrictedUsed(
            supabase,
            organization_id,
            preState.restriction_started_at
        );
    }

    const gateResult = evaluatePreUsageGate(preState, restrictedUsedBeforeCall);
    if (!gateResult.allowed) {
        console.warn(`[billing/usage] Call blocked for org ${organization_id}: ${gateResult.reason}`);
        // Return null to mimic idempotency bypass (webhook will still save call outcome, but not bill it)
        return null;
    }

    // 5. Calculate and Deduct Credits
    // 1 credit = 1 minute of call time (see services/billing/constants.ts)
    const credits_used = computeCreditsUsed(duration_seconds);
    const call_cost = computeCallCostInr(credits_used);

    // Stamp the calls row (atomic update — source of truth for the call itself)
    const { error: callUpdateErr } = await supabase
        .from("calls")
        .update({ credits_used, call_cost })
        .eq("id", call_id);

    if (callUpdateErr) {
        throw new Error(`[billing/usage] Failed to stamp calls row: ${callUpdateErr.message}`);
    }

    // Decrement organization credits
    const { error: orgUpdateErr } = await supabase.rpc(
        "decrement_organization_credits",
        { org_id: organization_id, amount: credits_used }
    );

    if (orgUpdateErr) {
        console.error(`[billing/usage] Org credit decrement failed:`, orgUpdateErr);
    }

    // Record the debit event in the ledger
    await supabase.from("organization_credit_events").insert({
        organization_id,
        event_type: "call_debit",
        amount: -credits_used,
        reference_type: "call",
        reference_id: call_id
    });

    console.log(`[billing/usage] Billed ${credits_used} credits for call ${call_id} to org ${organization_id}`);

    // 6. Reload state post-deduction
    const { data: postOrgData } = await supabase
        .from("organizations")
        .select("*")
        .eq("id", organization_id)
        .single();
    
    const postState: CreditAccountRuleState = {
        ...(postOrgData as OrgCreditRuleState),
        account_id: organization_id,
        remaining_balance: postOrgData.credits
    } as any;

    // 7. Compute restricted usage if active
    let restrictedUsedAfterCall = 0;
    if (postState.initial_restriction_active && postState.restriction_started_at) {
        restrictedUsedAfterCall = await getOrganizationRestrictedUsed(
            supabase,
            organization_id,
            postState.restriction_started_at
        );
    }

    // 8. Evaluate Post-Usage Rules
    const action = evaluatePostUsageRules(postState, config, restrictedUsedAfterCall);

    // 9. Execute Rule Actions
    const updates: Partial<OrgCreditRuleState> = {};
    let eventTypeToLog: CreditEventType | null = null;

    if (action.type === "pause_account") {
        updates.status = "paused";
        eventTypeToLog = "account_paused";

    } else if (action.type === "deactivate_account") {
        updates.status = "inactive";
        eventTypeToLog = "account_deactivated";

    } else if (action.type === "send_restricted_alert") {
        updates.restricted_alert_sent = true;
        eventTypeToLog = "restricted_alert_sent";
        await triggerAlertWorkflow(organization_id, "restricted_low_credit", {
            restrictedUsed: restrictedUsedAfterCall, limit: postState.restricted_limit
        });

    } else if (action.type === "send_global_alert") {
        updates.global_alert_sent = true;
        eventTypeToLog = "global_alert_sent";
        await triggerAlertWorkflow(organization_id, "global_low_credit", { remaining: postState.remaining_balance });
    }

    if (Object.keys(updates).length > 0) {
        await supabase.from("organizations").update(updates).eq("id", organization_id);
    }

    if (eventTypeToLog) {
        await supabase.from("organization_credit_events").insert({
            organization_id,
            event_type: eventTypeToLog,
            reference_type: "call",
            reference_id: call_id,
            notes: JSON.stringify({ action, restrictedUsed: restrictedUsedAfterCall })
        });
    }

    return { credits_used };
}

/**
 * hasEnoughCredits
 * 
 * Simple check to verify if an organization has enough credits to start a call.
 * Used by the Campaign Runner to prevent dialing if the balance is zero.
 */
export async function hasEnoughCredits(
    supabase: SupabaseClient,
    leadId: string
): Promise<{ allowed: boolean; reason?: string }> {
    // 1. Resolve organization
    const { data: chain } = await supabase
        .from("campaign_leads")
        .select("campaigns(workspace_id, workspaces(organization_id))")
        .eq("id", leadId)
        .maybeSingle();

    const organization_id = (chain?.campaigns as any)?.workspaces?.organization_id ?? null;
    if (!organization_id) return { allowed: false, reason: "organization_resolution_failed" };

    // 2. Check Org Balance & Status
    const { data: orgData } = await supabase
        .from("organizations")
        .select("credits, status")
        .eq("id", organization_id)
        .single();

    if (!orgData) return { allowed: false, reason: "organization_not_found" };
    
    if (orgData.status === "paused" || orgData.status === "inactive") {
        return { allowed: false, reason: "account_suspended" };
    }

    if ((orgData.credits || 0) <= 0.1) { // Threshold of 0.1 credits (~6 seconds)
        return { allowed: false, reason: "insufficient_credits" };
    }

    return { allowed: true };
}
