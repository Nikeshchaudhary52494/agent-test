import type { SupabaseClient } from "@supabase/supabase-js";

export type OrgCreditEvent = {
    id: string;
    organization_id: string;
    event_type: string;
    amount: number;
    balance_after: number;
    reference_type: string | null;
    reference_id: string | null;
    notes: string | null;
    created_at: string;
};

export async function getOrganizationCreditLedger(
    supabase: SupabaseClient,
    organization_id: string,
    filters: {
        event_type?: string;
        from?: string;
        to?: string;
        limit?: number;
    } = {}
): Promise<OrgCreditEvent[]> {
    const { event_type, from, to, limit = 100 } = filters;

    let query = supabase
        .from("organization_credit_events")
        .select("*")
        .eq("organization_id", organization_id)
        .order("created_at", { ascending: false })
        .limit(limit);

    if (event_type) {
        query = query.eq("event_type", event_type);
    }
    if (from) {
        query = query.gte("created_at", from);
    }
    if (to) {
        query = query.lte("created_at", to);
    }

    const { data, error } = await query;

    if (error) {
        throw new Error(`Failed to fetch credit ledger: ${error.message}`);
    }

    return (data ?? []) as OrgCreditEvent[];
}
