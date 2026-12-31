import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const supabase = await createClient();
    // Always use getUser() for sensitive account operations to confirm live session on Auth server
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          ok: false,
          error: "Sesi tidak valid atau sudah berakhir.",
          errorEn: "Invalid or expired session.",
        },
        {
          status: 401,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "SUPABASE_SECRET_KEY belum dikonfigurasi di server (.env.local / Vercel).",
          errorEn:
            "SUPABASE_SECRET_KEY is not configured on the server (.env.local / Vercel).",
        },
        {
          status: 503,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }

    // Best-effort cleanup of user's avatar folder in Supabase Storage
    try {
      const { data: files } = await admin.storage
        .from("avatars")
        .list(user.id, { limit: 50 });
      if (files && files.length > 0) {
        const paths = files.map((f) => `${user.id}/${f.name}`);
        await admin.storage.from("avatars").remove(paths);
      }
    } catch {
      // Non-fatal if storage folder is already empty
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      console.error("[/api/account/delete] deleteUser failed:", deleteError.message);
      return NextResponse.json(
        {
          ok: false,
          error: "Gagal menghapus akun saat ini. Coba lagi beberapa saat lagi.",
          errorEn: "Failed to delete account right now. Please try again later.",
        },
        {
          status: 500,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }

    await supabase.auth.signOut({ scope: "local" }).catch(() => {});

    return NextResponse.json(
      { ok: true },
      {
        status: 200,
        headers: { "Cache-Control": "private, no-store" },
      }
    );
  } catch (err) {
    console.error("[/api/account/delete] unexpected error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: "Terjadi kesalahan server saat menghapus akun.",
        errorEn: "Server error while deleting account.",
      },
      {
        status: 500,
        headers: { "Cache-Control": "private, no-store" },
      }
    );
  }
}
