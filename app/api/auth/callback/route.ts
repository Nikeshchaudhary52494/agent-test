import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const code = requestUrl.searchParams.get("code");
    const next = requestUrl.searchParams.get("next") ?? "/voice-agents";

    if (code) {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (!error) {
        return NextResponse.redirect(`${requestUrl.origin}${next}`);
      }
    }

    return NextResponse.redirect(`${requestUrl.origin}/login?error=Invalid+or+expired+link`);
  } catch (error) {
    console.error("Auth callback error:", error);
    return NextResponse.redirect(`${new URL(request.url).origin}/login?error=Something+went+wrong`);
  }
}