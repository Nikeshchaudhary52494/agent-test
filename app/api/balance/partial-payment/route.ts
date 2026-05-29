import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { activatePartialPayment } from "@/services/balance";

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

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    const record = await activatePartialPayment(supabase, {
      account_id: accountId,
      amount,
      notes,
      // Note: activatePartialPayment signature in credits.ts 
      // is (supabase, params: { account_id, amount, notes? })
    });

    return NextResponse.json({ success: true, record });
  } catch (err: any) {
    console.error("[api/credits/partial-payment]", err);
    return NextResponse.json({ error: err.message || "Internal Error" }, { status: 500 });
  }
}
