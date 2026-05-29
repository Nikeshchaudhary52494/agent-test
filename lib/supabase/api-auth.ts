/**
 * lib/supabase/api-auth.ts
 *
 * Resolves the authenticated Supabase user from an incoming API request,
 * supporting BOTH cookie-based sessions (browser) and Bearer token auth
 * (Postman, mobile clients, server-to-server).
 *
 * Priority:
 *   1. Authorization: Bearer <token>  — verified + user-scoped client built
 *   2. Cookie session                 — resolved via the SSR createClient()
 *
 * Returns { user, supabase } where `supabase` is already scoped to the user,
 * so RLS queries in routes work correctly regardless of auth method.
 */

import { NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient, createServiceClient } from "./server";

type AuthResult =
  | { user: User; supabase: SupabaseClient }
  | { user: null; supabase: null };

export async function resolveUser(req: NextRequest): Promise<AuthResult> {
  // ── 1. Try Bearer token from Authorization header ─────────────────────────
  const authHeader = req.headers.get("authorization");
  const bearerToken =
    authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  if (bearerToken) {
    // Verify the JWT using the service client (bypasses RLS, just validates token)
    const serviceClient = createServiceClient();
    const { data: { user }, error } = await serviceClient.auth.getUser(bearerToken);

    if (!error && user) {
      // Build a USER-SCOPED plain supabase-js client with the JWT injected.
      // This makes all subsequent .from() queries run under the user's identity,
      // so RLS policies (which filter by auth.uid()) work correctly.
      const userScopedClient = createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        {
          global: {
            headers: {
              Authorization: `Bearer ${bearerToken}`,
            },
          },
        }
      );
      return { user, supabase: userScopedClient };
    }
  }

  // ── 2. Fall back to cookie-based session ──────────────────────────────────
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return { user: null, supabase: null };
  }

  return { user, supabase };
}
