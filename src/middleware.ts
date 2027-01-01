import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const OPS_ROUTE_PREFIX = "/ops-jadwalin";

function isEdgeAdminUserId(userId: string | null | undefined): boolean {
  if (!userId) return false;
  const raw = process.env.ADMIN_USER_ID || "";
  const allowed = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return false;

  const target = userId.trim().toLowerCase();
  return allowed.some((id) => {
    if (id.length !== target.length) return false;
    let diff = 0;
    for (let i = 0; i < id.length; i++) {
      diff |= id.charCodeAt(i) ^ target.charCodeAt(i);
    }
    return diff === 0;
  });
}

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    return supabaseResponse;
  }

  // Always create a fresh client per request (Vercel Fluid Compute safe)
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        if (headers) {
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        }
      },
    },
  });

  const pathname = request.nextUrl.pathname;
  const isOpsRoute =
    pathname === OPS_ROUTE_PREFIX || pathname.startsWith(`${OPS_ROUTE_PREFIX}/`);

  if (isOpsRoute) {
    // Strictly verify live session on Supabase Auth server and match ADMIN_USER_ID
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user || !isEdgeAdminUserId(user.id)) {
      // Stealth 404: rewrite to non-existent route so Next.js renders standard 404 page
      const rewriteRes = NextResponse.rewrite(
        new URL("/__not_found_stealth__", request.url)
      );
      rewriteRes.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      rewriteRes.headers.set("Cache-Control", "private, no-store");
      return rewriteRes;
    }

    supabaseResponse.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    supabaseResponse.headers.set("Cache-Control", "private, no-store");
    return supabaseResponse;
  }

  // Verify & refresh session JWT claims if nearing expiry
  await supabase.auth.getClaims();

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|sw\\.js|api/cron/|api/whatsapp/webhook|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
