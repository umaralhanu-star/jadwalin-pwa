import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAdminUserId, OPS_HEADERS } from "@/lib/ops/auth";
import { getAppSettings, getUserControl } from "@/lib/ops/controls";

export const dynamic = "force-dynamic";

/**
 * Returns live account restriction & global maintenance state for the current session.
 * Also reports whether the current user is an authorized operator (without exposing any admin UUID).
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    const settings = await getAppSettings();

    if (error || !user) {
      return NextResponse.json(
        {
          authenticated: false,
          isAdmin: false,
          isBanned: false,
          bannedReason: null,
          forceLogoutAt: null,
          lastSignInAt: null,
          maintenanceMode: settings.maintenance_mode,
          maintenanceMessage: settings.maintenance_message,
        },
        { status: 200, headers: OPS_HEADERS }
      );
    }

    const isAdmin = isAdminUserId(user.id);
    const control = await getUserControl(user.id);

    return NextResponse.json(
      {
        authenticated: true,
        isAdmin,
        isBanned: !isAdmin && control.is_banned,
        bannedReason: control.banned_reason,
        forceLogoutAt: !isAdmin ? control.force_logout_at : null,
        lastSignInAt: user.last_sign_in_at ?? null,
        maintenanceMode: !isAdmin && settings.maintenance_mode,
        maintenanceMessage: settings.maintenance_message,
      },
      { status: 200, headers: OPS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        authenticated: false,
        isAdmin: false,
        isBanned: false,
        bannedReason: null,
        forceLogoutAt: null,
        lastSignInAt: null,
        maintenanceMode: false,
        maintenanceMessage: "",
      },
      { status: 200, headers: OPS_HEADERS }
    );
  }
}
