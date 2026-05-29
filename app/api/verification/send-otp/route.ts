import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { sendEmailOTP } from "@/services/verification/emailVerification";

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
    const { email } = await req.json();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
    }

    await sendEmailOTP(supabase, accountId, email);

    return NextResponse.json({ success: true, message: "OTP sent successfully" });

  } catch (err: any) {
    const status = err.message.includes("Too many") ? 429 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
