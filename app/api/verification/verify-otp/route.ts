import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { verifyEmailOTP } from "@/services/verification/emailVerification";

export async function POST(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    if (!accountId) {
      return NextResponse.json({ error: "No account context found" }, { status: 403 });
    }
    const { email, otp } = await req.json();

    if (!email || !otp) {
      return NextResponse.json({ error: "Email and OTP are required" }, { status: 400 });
    }

    await verifyEmailOTP(supabase, accountId, email, otp);

    return NextResponse.json({ success: true, message: "Email verified successfully" });

  } catch (err: any) {
    let status = 400;
    if (err.message.includes("No verification request found")) status = 404;
    if (err.message.includes("Too many failed attempts")) status = 403;
    
    return NextResponse.json({ error: err.message }, { status });
  }
}
