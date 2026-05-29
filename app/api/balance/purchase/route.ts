/**
 * POST /api/credits/purchase
 * Records a new credit purchase against an account.
 *
 * Two-layer auth:
 *   1. createClient().auth.getUser() — must have a valid session (401 if not)
 *   2. Account ownership verified via profiles table (403 if mismatch)
 *   3. Actual DB write uses createServiceClient() to bypass RLS
 *
 * Body: { account_id: string, amount: number, notes?: string, purchased_at?: string }
 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { recordBalancePurchase } from "@/services/balance";

export async function POST(req: NextRequest) {
  try {
    // ── 1. Verify session ──────────────────────────────────────────────────
    const { user, supabase: rlsClient } = await resolveUser(req);
    if (!user || !rlsClient) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // ── 2. Verify account ownership ────────────────────────────────────────
    const body = await req.json();
    const { account_id, amount, notes, purchased_at } = body ?? {};

    if (!account_id || !amount) {
      return NextResponse.json(
        { error: "account_id and amount are required" },
        { status: 400 }
      );
    }
    if (typeof amount !== "number" || amount <= 0) {
      return NextResponse.json(
        { error: "amount must be a positive number" },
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

    // ── 3. Write via service role (bypasses RLS for the insert) ───────────
    const serviceClient = createServiceClient();
    const purchase = await recordBalancePurchase(serviceClient, {
      account_id,
      amount,
      notes: notes ?? null,
      created_by: user.id,
      purchased_at: purchased_at ?? null,
    });

    return NextResponse.json({ data: purchase }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/credits/purchase]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    const isCapExceeded = message.includes("exceed") || message.includes("committed");
    return NextResponse.json({ error: message }, { status: isCapExceeded ? 422 : 500 });
  }
}
