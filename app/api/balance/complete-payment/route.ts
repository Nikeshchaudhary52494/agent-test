import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { completePayment } from "@/services/balance";

export async function POST(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    if (!accountId) {
      return NextResponse.json({ error: "No account context" }, { status: 403 });
    }

    const body = await req.json();
    const { amount, notes } = body;

    // amount 0 might be allowed if completing without additional purchase, 
    // but the recordCreditPurchase inside completePayment might require > 0.
    // However, the rule was "Record remaining purchase".
    if (typeof amount !== 'number' || amount < 0) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    const record = await completePayment(supabase, {
      account_id: accountId,
      amount,
      notes
    });

    return NextResponse.json({ success: true, record });
  } catch (err: any) {
    console.error("[api/credits/complete-payment]", err);
    return NextResponse.json({ error: err.message || "Internal Error" }, { status: 500 });
  }
}
