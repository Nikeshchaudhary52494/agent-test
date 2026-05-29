import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { disconnectComposio } from "@/services/integrations/composio/service";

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

    const body = await req.json();
    const provider = body.provider?.toLowerCase();

    if (!provider) {
      return NextResponse.json({ error: "Provider is required" }, { status: 400 });
    }

    await disconnectComposio(supabase, accountId, provider);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[api/integrations/composio/disconnect]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
