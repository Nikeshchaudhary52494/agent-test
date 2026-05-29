import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  );
}

/**
 * createServiceClient
 *
 * Returns a Supabase client initialised with the service-role key.
 * This client BYPASSES all Row Level Security (RLS) policies.
 *
 * Use ONLY in:
 *   - Server-side API routes that have no authenticated user context
 *     (e.g. the Omnidim webhook)
 *   - Service-layer writes that must succeed regardless of the caller's
 *     tenant (e.g. credit ledger inserts, account balance updates)
 *
 * NEVER:
 *   - Import this in client components or browser bundles
 *   - Use NEXT_PUBLIC_ prefix on SUPABASE_SERVICE_ROLE_KEY
 *   - Expose the return value to untrusted callers
 *
 * Uses createClient from @supabase/supabase-js (not @supabase/ssr)
 * because there is no cookie / session context at the call site.
 */
export function createServiceClient() {
  return createSupabaseClient( // ← aliased @supabase/supabase-js, NOT the SSR createServerClient
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY! // no NEXT_PUBLIC_ prefix — server-only
  );
}
