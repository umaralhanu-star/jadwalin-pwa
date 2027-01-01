import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAdminUserId, OPS_HEADERS } from "@/lib/ops/auth";

export const dynamic = "force-dynamic";

/**
 * Lightweight check used by ProfilTab to decide whether to render the hidden
 * Developer Ops entry. Always returns 200 { authorized: boolean } so regular
 * users never see noisy 404 errors or leak admin route metadata.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    const authorized = Boolean(!error && user && isAdminUserId(user.id));
    return NextResponse.json({ authorized }, { status: 200, headers: OPS_HEADERS });
  } catch {
    return NextResponse.json(
      { authorized: false },
      { status: 200, headers: OPS_HEADERS }
    );
  }
}
