import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const type = searchParams.get("type");
  const errorDesc =
    searchParams.get("error_description") || searchParams.get("error");

  if (errorDesc) {
    const errUrl = new URL("/", origin);
    errUrl.searchParams.set("auth_error", errorDesc);
    const res = NextResponse.redirect(errUrl);
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const errUrl = new URL("/", origin);
      errUrl.searchParams.set("auth_error", error.message);
      const res = NextResponse.redirect(errUrl);
      res.headers.set("Cache-Control", "private, no-store");
      return res;
    }
  }

  const redirectUrl = new URL("/", origin);
  if (type === "recovery") {
    redirectUrl.searchParams.set("auth", "recovery");
  }

  const response = NextResponse.redirect(redirectUrl);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
