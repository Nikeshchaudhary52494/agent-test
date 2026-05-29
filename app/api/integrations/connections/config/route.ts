import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";
import { getAccountAgentContext } from "@/lib/account/agent-context";
import { updateConnectionConfig } from "@/services/integrations/connections/service";

export async function PATCH(req: NextRequest) {
  try {
    const { user, supabase } = await resolveUser(req);
    if (!user || !supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await getAccountAgentContext(supabase, user);
    if (!accountId) {
      return NextResponse.json({ error: "No account context found" }, { status: 403 });
    }
    const { provider, config } = await req.json();

    if (!provider || !config) {
      return NextResponse.json({ error: "provider and config are required" }, { status: 400 });
    }

    const result = await updateConnectionConfig(supabase, accountId, provider, config);

    return NextResponse.json(result);

  } catch (err: any) {
    console.error("[api/integrations/connections/config]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
