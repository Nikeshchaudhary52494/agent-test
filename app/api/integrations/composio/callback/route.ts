import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { handleComposioCallback } from "@/services/integrations/composio/service";

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const accountId = url.searchParams.get("accountId");
    const provider = url.searchParams.get("provider");
    const connectedAccountId = url.searchParams.get("connectedAccountId");

    if (!accountId || !provider) {
       console.error(`[api/integrations/composio/callback] Missing params - accountId: ${accountId}, provider: ${provider}`);
       return NextResponse.redirect(new URL("/integrations?error=missing_params", req.url));
    }

    console.log(`[api/integrations/composio/callback] Processing ${provider} for account ${accountId}`);

    const supabase = createServiceClient();

    await handleComposioCallback(supabase, accountId, provider, connectedAccountId);

    // Redirect back to integrations page
    return NextResponse.redirect(new URL(`/integrations?success=true&provider=${provider}`, req.url));

  } catch (err: any) {
    console.error("[api/integrations/composio/callback]", err);
    return NextResponse.redirect(new URL("/integrations?error=callback_failed", req.url));
  }
}
