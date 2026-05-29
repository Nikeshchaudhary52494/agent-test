import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountStatus, PurchasePhase } from "@/lib/types";

export type OrgCreditSummary = {
    organization_id: string;
    organization_name: string;
    status: AccountStatus;
    purchase_phase: PurchasePhase;
    current_credits: number;
    total_purchased: number;
    total_spent: number;
    currency: string;
};

export async function getOrganizationCreditSummary(
    supabase: SupabaseClient,
    organization_id: string
): Promise<OrgCreditSummary> {
    // 1. Fetch current org state
    const { data: org, error: orgErr } = await supabase
        .from("organizations")
        .select("name, status, purchase_phase, credits, currency")
        .eq("id", organization_id)
        .single();

    if (orgErr || !org) {
        throw new Error(`Failed to fetch credit summary: ${orgErr?.message ?? "not found"}`);
    }

    // 2. Fetch aggregate stats from ledger
    const { data: aggregates, error: aggErr } = await supabase
        .from("organization_credit_events")
        .select("amount")
        .eq("organization_id", organization_id);

    let total_purchased = 0;
    let total_spent = 0;

    if (!aggErr && aggregates) {
        aggregates.forEach(event => {
            const amt = Number(event.amount) || 0;
            if (amt > 0) {
                total_purchased += amt;
            } else if (amt < 0) {
                total_spent += Math.abs(amt);
            }
        });
    }

    return {
        organization_id,
        organization_name: org.name,
        status: org.status as AccountStatus,
        purchase_phase: org.purchase_phase as PurchasePhase,
        current_credits: Number(org.credits),
        total_purchased,
        total_spent,
        currency: org.currency ?? "INR"
    };
}
