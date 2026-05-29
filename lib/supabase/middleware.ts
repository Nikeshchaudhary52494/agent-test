import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Update request cookies
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value));
          
          // Re-create the response object so we can write cookies to it
          supabaseResponse = NextResponse.next({
            request,
          });
          
          // Write updated cookies to the response
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Do not put logic before getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Define unprotected routes
  const isAuthRoute = request.nextUrl.pathname.startsWith('/login') || 
                      request.nextUrl.pathname.startsWith('/signup') || 
                      request.nextUrl.pathname.startsWith('/reset-password') ||
                      request.nextUrl.pathname.startsWith('/api/auth/callback');

  const isApiRoute = request.nextUrl.pathname.startsWith('/api/');

  // Skip static assets
  const isStatic = request.nextUrl.pathname.startsWith('/_next') || 
                   request.nextUrl.pathname.includes('.');

  if (!isStatic) {
    if (!user && !isAuthRoute && !isApiRoute) {
      // Redirect to login if unauthenticated
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      return NextResponse.redirect(url);
    }

    if (user && isAuthRoute && !request.nextUrl.pathname.startsWith('/api/auth/callback')) {
      // Redirect to dashboard if authenticated and trying to access auth pages
      const url = request.nextUrl.clone();
      url.pathname = '/voice-agents';
      return NextResponse.redirect(url);
    }
    
    // Explicitly handle root layout since page.tsx redirects to dashboard (which would redirect to login if unauth'd)
    if (user && request.nextUrl.pathname === '/') {
      const url = request.nextUrl.clone();
      url.pathname = '/voice-agents';
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
