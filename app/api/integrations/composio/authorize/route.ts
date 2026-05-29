import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { initiateComposioAuth } from "@/services/integrations/composio/service";

export async function GET(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    if (!accountId) {
      return NextResponse.json({ error: "No account context found" }, { status: 403 });
    }

    const provider = req.nextUrl.searchParams.get("provider");
    if (!provider) {
      return NextResponse.json({ error: "Provider is required" }, { status: 400 });
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || `${req.nextUrl.protocol}//${req.nextUrl.host}`;

    const { redirectUrl } = await initiateComposioAuth(accountId, provider, baseUrl);

    return NextResponse.json({ url: redirectUrl });

  } catch (err: any) {
    console.error("[api/integrations/composio/authorize]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
