/**
 * POST /api/credits/commitment
 * Records a new credit commitment (contractual cap) for an account.
 *
 * Two-layer auth:
 *   1. createClient().auth.getUser() — must have a valid session (401 if not)
 *   2. Account ownership verified via profiles table (403 if mismatch)
 *   3. Actual DB write uses createServiceClient() to bypass RLS
 *
 * Body: { account_id: string, committed_amount: number, reason?: string, effective_at?: string }
 */
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { recordBalanceCommitment } from "@/services/balance";

export async function POST(req: NextRequest) {
  try {
    // ── 1. Verify session ──────────────────────────────────────────────────
    const { user, supabase: rlsClient } = await resolveUser(req);
    if (!user || !rlsClient) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // ── 2. Parse + validate body ───────────────────────────────────────────
    const body = await req.json();
    const { account_id, committed_amount, reason, effective_at } = body ?? {};

    if (!account_id || !committed_amount) {
      return NextResponse.json(
        { error: "account_id and committed_amount are required" },
        { status: 400 }
      );
    }
    if (typeof committed_amount !== "number" || committed_amount <= 0) {
      return NextResponse.json(
        { error: "committed_amount must be a positive number" },
        { status: 400 }
      );
    }

    // ── 3. Verify account ownership ────────────────────────────────────────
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

    // ── 4. Write via service role ──────────────────────────────────────────
    const serviceClient = createServiceClient();
    const commitment = await recordBalanceCommitment(serviceClient, {
      account_id,
      amount: committed_amount,
      reason: reason ?? null,
      created_by: user.id,
      effective_at: effective_at ?? null,
    });

    return NextResponse.json({ data: commitment }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/credits/commitment]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    const isCapViolation = message.includes("cannot be less than");
    return NextResponse.json({ error: message }, { status: isCapViolation ? 422 : 500 });
  }
}
