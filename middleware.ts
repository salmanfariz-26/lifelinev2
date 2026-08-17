/**
 * LifeLine — Next.js Middleware
 *
 * Runs on every request. Validates the Supabase session cookie.
 * Protects /doctor/* and /frontdesk/* routes.
 * Unauthenticated users are redirected to /login.
 * Authenticated users visiting /login are redirected to their dashboard.
 *
 * CROSS-ROLE ENFORCEMENT:
 *   - A doctor attempting to access /frontdesk/* is redirected to /doctor/dashboard.
 *   - A front_desk user attempting to access /doctor/* is redirected to /frontdesk/dashboard.
 *   - This is enforced server-side via the profiles table, not by trusting the client.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder';

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session so it doesn't expire
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Define protected route prefixes
  const isDoctorRoute = pathname.startsWith('/doctor');
  const isFrontDeskRoute = pathname.startsWith('/frontdesk');
  const isProtected = isDoctorRoute || isFrontDeskRoute;

  // If accessing a protected route without a valid session → redirect to login
  if (isProtected && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('redirected', 'true');
    return NextResponse.redirect(loginUrl);
  }

  // If authenticated and accessing a protected route → enforce cross-role authorization
  if (isProtected && user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const userRole = profile?.role;

    // No profile found → sign out and redirect to login
    if (!userRole) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.searchParams.set('redirected', 'true');
      loginUrl.searchParams.set('error', 'no_profile');
      return NextResponse.redirect(loginUrl);
    }

    // Doctor trying to access /frontdesk/* → redirect to /doctor/dashboard
    if (isDoctorRoute && userRole === 'front_desk') {
      return NextResponse.redirect(new URL('/frontdesk/dashboard', request.url));
    }

    // Front desk trying to access /doctor/* → redirect to /frontdesk/dashboard
    if (isFrontDeskRoute && userRole === 'doctor') {
      return NextResponse.redirect(new URL('/doctor/dashboard', request.url));
    }
  }

  // If authenticated user visits /login → redirect to their dashboard
  if (pathname === '/login' && user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role === 'doctor') {
      return NextResponse.redirect(new URL('/doctor/dashboard', request.url));
    } else if (profile?.role === 'front_desk') {
      return NextResponse.redirect(new URL('/frontdesk/dashboard', request.url));
    }
  }

  // Root / → redirect to login if unauthenticated, dashboard if authenticated
  if (pathname === '/') {
    if (!user) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    // Fetch role and redirect to appropriate dashboard
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role === 'doctor') {
      return NextResponse.redirect(new URL('/doctor/dashboard', request.url));
    } else if (profile?.role === 'front_desk') {
      return NextResponse.redirect(new URL('/frontdesk/dashboard', request.url));
    }

    return NextResponse.redirect(new URL('/login', request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths EXCEPT:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - Public API routes that don't need auth (triage health check GET)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
