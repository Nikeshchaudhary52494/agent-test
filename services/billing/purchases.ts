import type { SupabaseClient } from "@supabase/supabase-js";
import { SIGNUP_BONUS_CREDITS } from "./constants";

/**
 * grantSignupBonus
 *
 * Called once when a new organization is created (from the onboarding trigger
 * or the POST /api/organizations route). Grants the user ₹100 worth of free
 * credits (SIGNUP_BONUS_CREDITS = 16.67 minutes @ ₹6/min).
 *
 * Idempotent: skips if the org already has credits or a prior signup_bonus event.
 */
export async function grantSignupBonus(
    supabase: SupabaseClient,
    organization_id: string
): Promise<void> {
    // Idempotency: skip if a signup bonus was already granted
    const { data: existing } = await supabase
        .from("organization_credit_events")
        .select("id")
        .eq("organization_id", organization_id)
        .eq("event_type", "signup_bonus")
        .maybeSingle();

    if (existing) {
        console.log(`[billing/purchases] Signup bonus already granted for org ${organization_id}. Skipping.`);
        return;
    }

    await addOrganizationCredits(supabase, {
        organization_id,
        amount: SIGNUP_BONUS_CREDITS,
        phase: "partial",
        notes: "₹60 / $1 free signup bonus (10 minutes of free calls)",
    });

    // Overwrite event_type from 'credit_purchase' to 'signup_bonus' for clarity
    await supabase
        .from("organization_credit_events")
        .update({ event_type: "signup_bonus" })
        .eq("organization_id", organization_id)
        .eq("event_type", "credit_purchase")
        .order("created_at", { ascending: false })
        .limit(1);

    console.log(`[billing/purchases] Granted ${SIGNUP_BONUS_CREDITS} signup credits to org ${organization_id}`);
}

export async function addOrganizationCredits(
    supabase: SupabaseClient,
    params: {
        organization_id: string;
        amount: number;
        phase?: "partial" | "completed" | "top_up";
        notes?: string;
        created_by?: string;
    }
): Promise<void> {
    const { organization_id, amount, phase, notes, created_by } = params;

    if (!amount || amount === 0) {
        throw new Error("Credit amount must be non-zero.");
    }

    // 1. Fetch current org state
    const { data: org, error: orgErr } = await supabase
        .from("organizations")
        .select("credits, status, purchase_phase")
        .eq("id", organization_id)
        .single();

    if (orgErr || !org) {
        throw new Error(`Failed to fetch organization: ${orgErr?.message ?? "not found"}`);
    }

    // 2. Compute new values
    const newBalance = Number(org.credits) + amount;
    const updates: any = { credits: newBalance };

    if (phase) {
        updates.purchase_phase = phase;
    }

    // If adding credits and account is inactive, reactivate it
    if (amount > 0 && org.status === "inactive") {
        updates.status = "active";
    }

    // Reset alert flags since we just got a top-up
    if (amount > 0) {
        updates.global_alert_sent = false;
    }

    // 3. Update the organization directly
    const { error: updateErr } = await supabase
        .from("organizations")
        .update(updates)
        .eq("id", organization_id);

    if (updateErr) {
        throw new Error(`Failed to update organization credits: ${updateErr.message}`);
    }

    // 4. Record the transaction in the ledger
    const { error: insertErr } = await supabase
        .from("organization_credit_events")
        .insert({
            organization_id,
            event_type: phase === "top_up" ? "top_up" : "credit_purchase",
            amount,
            balance_after: newBalance,
            reference_type: "manual",
            notes: notes ?? null,
            created_by: created_by ?? null,
        });

    if (insertErr) {
        throw new Error(`Failed to record credit event: ${insertErr.message}`);
    }
}

export async function activatePartialPayment(
    supabase: SupabaseClient,
    params: { organization_id: string; amount: number; notes?: string }
) {
    // 1. Must be in "none" state
    const { data: org } = await supabase
        .from("organizations")
        .select("purchase_phase")
        .eq("id", params.organization_id)
        .single();
        
    if (org?.purchase_phase !== "none") {
        throw new Error("Organization is already in a payment phase.");
    }

    // 2. Add credits
    await addOrganizationCredits(supabase, {
        ...params,
        phase: "partial"
    });

    // 3. Activate restriction phase
    await supabase.from("organizations").update({
        initial_restriction_active: true,
        restricted_limit: 2000, // Default initial cap
        restriction_started_at: new Date().toISOString(),
        restricted_alert_sent: false,
    }).eq("id", params.organization_id);
}

export async function completePayment(
    supabase: SupabaseClient,
    params: { organization_id: string; amount: number; notes?: string }
) {
    // 1. Must be in "partial" state
    const { data: org } = await supabase
        .from("organizations")
        .select("purchase_phase")
        .eq("id", params.organization_id)
        .single();
        
    if (org?.purchase_phase !== "partial") {
        throw new Error("Organization is not in a partial payment phase.");
    }

    // 2. Add credits
    await addOrganizationCredits(supabase, {
        ...params,
        phase: "completed"
    });

    // 3. Remove restriction
    await supabase.from("organizations").update({
        initial_restriction_active: false,
    }).eq("id", params.organization_id);
}

export async function applyTopUp(
    supabase: SupabaseClient,
    params: { organization_id: string; amount: number; notes?: string; created_by?: string }
) {
    // Any org that has received credits before (including the signup bonus) can top up
    await addOrganizationCredits(supabase, {
        ...params,
        phase: "top_up"
    });
}
