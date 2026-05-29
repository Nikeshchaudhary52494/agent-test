/**
 * POST /api/credits/deduct
 * Records a credit deduction (negative adjustment) against an account.
 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { recordBalancePurchase } from "@/services/balance";

export async function POST(req: NextRequest) {
  try {
    const { user, supabase: rlsClient } = await resolveUser(req);
    if (!user || !rlsClient) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { account_id, amount, notes } = body ?? {};

    if (!account_id || !amount) {
      return NextResponse.json(
        { error: "account_id and amount are required" },
        { status: 400 }
      );
    }
    if (typeof amount !== "number" || amount <= 0) {
      return NextResponse.json(
        { error: "amount must be a positive number (it will be subtracted)" },
        { status: 400 }
      );
    }

    const { data: profile, error: profileErr } = await rlsClient
      .from("profiles")
      .select("account_id")
      .eq("id", user.id)
      .single();

    if (profileErr || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 403 });
    }
    if (profile.account_id !== account_id) {
      return NextResponse.json(
        { error: "Forbidden: account_id does not match your account" },
        { status: 403 }
      );
    }

    // Record as a negative purchase to reduce the balance
    const serviceClient = createServiceClient();
    const deduction = await recordBalancePurchase(serviceClient, {
      account_id,
      amount: -amount, // Negate the amount
      notes: notes ?? "Manual deduction",
      created_by: user.id,
    });

    return NextResponse.json({ data: deduction }, { status: 201 });
  } catch (err: any) {
    console.error("[POST /api/credits/deduct]", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
