import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { createServiceClient } from "@/lib/supabase/server";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { recordBalanceCommitment } from "@/services/balance";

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
    const { amount, reason } = body;

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    const serviceClient = createServiceClient();
    const record = await recordBalanceCommitment(serviceClient, {
      account_id: accountId,
      amount: amount,
      reason: reason || "Manual commitment",
      created_by: user.id
    });

    return NextResponse.json({ success: true, record });
  } catch (err: any) {
    console.error("[api/credits/commit]", err);
    return NextResponse.json({ error: err.message || "Internal Error" }, { status: 500 });
  }
}
