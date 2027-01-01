import { NextRequest, NextResponse } from "next/server";
import {
  isAdminUserId,
  logAdminAction,
  OPS_HEADERS,
  requireOpsAdmin,
  verifyAdminActionPin,
} from "@/lib/ops/auth";
import { isUuid } from "@/lib/supabase/mappers";

export const dynamic = "force-dynamic";

type UserActionType =
  | "ban"
  | "unban"
  | "kill_session"
  | "kill_user"
  | "wipe_data"
  | "wipe_bulk"
  | "update_limits";

interface UserActionBody {
  action?: UserActionType;
  targetUserId?: string;
  targetUserIds?: string[];
  pin?: string;
  reason?: string;
  confirmEmail?: string;
  alinDailyLimit?: number | null;
  waDisabled?: boolean;
  pushDisabled?: boolean;
  devNotes?: string | null;
}

async function wipeSingleUserActivityData(
  admin: NonNullable<ReturnType<typeof import("@/lib/supabase/admin").createAdminClient>>,
  userId: string
): Promise<void> {
  await Promise.all([
    admin.from("tasks").delete().eq("user_id", userId).is("class_id", null),
    admin.from("task_user_status").delete().eq("user_id", userId),
    admin.from("schedules").delete().eq("user_id", userId).is("class_id", null),
    admin.from("academic_events").delete().eq("user_id", userId),
    admin.from("class_members").delete().eq("user_id", userId),
    admin.from("study_group_members").delete().eq("user_id", userId),
    admin.from("alin_messages").delete().eq("user_id", userId),
    admin.from("notifications").delete().eq("user_id", userId),
    admin.from("push_subscriptions").delete().eq("user_id", userId),
    admin
      .from("profiles")
      .update({
        whatsapp_number: null,
        wa_reminder_enabled: false,
        notifs_last_read_at: null,
      })
      .eq("id", userId),
  ]);
}

export async function POST(req: NextRequest) {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { user: operator, admin } = auth;

  let body: UserActionBody;
  try {
    body = (await req.json()) as UserActionBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload tidak valid." },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  const action = body.action;

  // Handle bulk wipe separately (multiple targetUserIds, 1 PIN verification)
  if (action === "wipe_bulk") {
    const rawIds = Array.isArray(body.targetUserIds) ? body.targetUserIds : [];
    const validIds = Array.from(
      new Set(
        rawIds
          .map((id) => (typeof id === "string" ? id.trim() : ""))
          .filter((id) => isUuid(id) && !isAdminUserId(id))
      )
    ).slice(0, 20);

    if (validIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Pilih minimal 1 user non-admin untuk di-wipe." },
        { status: 400, headers: OPS_HEADERS }
      );
    }

    const pinCheck = await verifyAdminActionPin(
      admin,
      operator.id,
      body.pin,
      "user:wipe_bulk"
    );
    if (!pinCheck.ok) {
      return NextResponse.json(
        { ok: false, error: pinCheck.error },
        { status: pinCheck.status, headers: OPS_HEADERS }
      );
    }

    const { data: targetProfiles } = await admin
      .from("profiles")
      .select("id, email")
      .in("id", validIds);

    const targets = targetProfiles || [];
    for (const t of targets) {
      await wipeSingleUserActivityData(admin, t.id);
    }

    await logAdminAction(admin, {
      adminUserId: operator.id,
      action: "user_wipe_bulk",
      targetType: "user",
      targetId: `${targets.length}_users`,
      details: {
        count: targets.length,
        emails: targets.map((t) => t.email),
      },
    });

    return NextResponse.json(
      {
        ok: true,
        wipedCount: targets.length,
        message: `Data dari ${targets.length} akun berhasil dibersihkan (akun tetap aktif).`,
      },
      { status: 200, headers: OPS_HEADERS }
    );
  }

  const targetUserId = (body.targetUserId || "").trim();

  if (!action || !isUuid(targetUserId)) {
    return NextResponse.json(
      { ok: false, error: "Aksi atau targetUserId tidak valid." },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  // Safety lock: never allow banning/killing/wiping an admin account
  if (
    (action === "ban" ||
      action === "kill_session" ||
      action === "kill_user" ||
      action === "wipe_data") &&
    isAdminUserId(targetUserId)
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: "Akun operator/admin tidak dapat dibanned, di-wipe, atau dihapus dari konsol.",
      },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  const { data: targetProfile } = await admin
    .from("profiles")
    .select("id, email, full_name")
    .eq("id", targetUserId)
    .maybeSingle();

  if (!targetProfile) {
    return NextResponse.json(
      { ok: false, error: "Target user tidak ditemukan." },
      { status: 404, headers: OPS_HEADERS }
    );
  }

  // Require Admin PIN for destructive / high-impact actions
  const requiresPin =
    action === "ban" ||
    action === "unban" ||
    action === "kill_session" ||
    action === "kill_user" ||
    action === "wipe_data";

  if (requiresPin) {
    const pinCheck = await verifyAdminActionPin(
      admin,
      operator.id,
      body.pin,
      `user:${action}`
    );
    if (!pinCheck.ok) {
      return NextResponse.json(
        { ok: false, error: pinCheck.error },
        { status: pinCheck.status, headers: OPS_HEADERS }
      );
    }
  }

  const nowIso = new Date().toISOString();

  if (action === "ban") {
    const reason =
      (body.reason || "").trim().slice(0, 300) ||
      "Akun ditangguhkan oleh administrator.";

    const { error: upsertErr } = await admin.from("user_controls").upsert(
      {
        user_id: targetUserId,
        is_banned: true,
        banned_reason: reason,
        banned_at: nowIso,
        force_logout_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: "user_id" }
    );
    if (upsertErr) {
      return NextResponse.json(
        { ok: false, error: upsertErr.message },
        { status: 500, headers: OPS_HEADERS }
      );
    }

    // Also lock out Supabase Auth sign-ins & refresh tokens
    const { error: authErr } = await admin.auth.admin.updateUserById(
      targetUserId,
      { ban_duration: "876000h" }
    );

    await logAdminAction(admin, {
      adminUserId: operator.id,
      action: "user_ban",
      targetType: "user",
      targetId: targetUserId,
      details: {
        email: targetProfile.email,
        reason,
        authBanApplied: !authErr,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message: `User ${targetProfile.email} berhasil dibanned.`,
      },
      { status: 200, headers: OPS_HEADERS }
    );
  }

  if (action === "unban") {
    const { error: upsertErr } = await admin.from("user_controls").upsert(
      {
        user_id: targetUserId,
        is_banned: false,
        banned_reason: null,
        banned_at: null,
        updated_at: nowIso,
      },
      { onConflict: "user_id" }
    );
    if (upsertErr) {
      return NextResponse.json(
        { ok: false, error: upsertErr.message },
        { status: 500, headers: OPS_HEADERS }
      );
    }

    const { error: authErr } = await admin.auth.admin.updateUserById(
      targetUserId,
      { ban_duration: "none" }
    );

    await logAdminAction(admin, {
      adminUserId: operator.id,
      action: "user_unban",
      targetType: "user",
      targetId: targetUserId,
      details: {
        email: targetProfile.email,
        authUnbanApplied: !authErr,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message: `Ban untuk ${targetProfile.email} telah dicabut.`,
      },
      { status: 200, headers: OPS_HEADERS }
    );
  }

  if (action === "kill_session") {
    const { error: upsertErr } = await admin.from("user_controls").upsert(
      {
        user_id: targetUserId,
        force_logout_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: "user_id" }
    );
    if (upsertErr) {
      return NextResponse.json(
        { ok: false, error: upsertErr.message },
        { status: 500, headers: OPS_HEADERS }
      );
    }

    // Remove push subscriptions so killed sessions stop receiving pushes until re-login
    await admin
      .from("push_subscriptions")
      .delete()
      .eq("user_id", targetUserId);

    await logAdminAction(admin, {
      adminUserId: operator.id,
      action: "user_kill_session",
      targetType: "user",
      targetId: targetUserId,
      details: { email: targetProfile.email, forceLogoutAt: nowIso },
    });

    return NextResponse.json(
      {
        ok: true,
        message: `Sesi ${targetProfile.email} berhasil diputus (paksa logout).`,
      },
      { status: 200, headers: OPS_HEADERS }
    );
  }

  if (action === "wipe_data") {
    await wipeSingleUserActivityData(admin, targetUserId);

    await logAdminAction(admin, {
      adminUserId: operator.id,
      action: "user_wipe_data",
      targetType: "user",
      targetId: targetUserId,
      details: {
        email: targetProfile.email,
        fullName: targetProfile.full_name,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message: `Seluruh data aktivitas ${targetProfile.email} berhasil dibersihkan (akun tetap aktif).`,
      },
      { status: 200, headers: OPS_HEADERS }
    );
  }

  if (action === "kill_user") {
    const confirmEmail = (body.confirmEmail || "").trim().toLowerCase();
    if (confirmEmail !== targetProfile.email.trim().toLowerCase()) {
      return NextResponse.json(
        {
          ok: false,
          error: "Email konfirmasi tidak cocok dengan akun target.",
        },
        { status: 400, headers: OPS_HEADERS }
      );
    }

    // 1. Mark force_logout & cleanup avatar storage
    try {
      const { data: files } = await admin.storage
        .from("avatars")
        .list(targetUserId, { limit: 50 });
      if (files && files.length > 0) {
        await admin.storage
          .from("avatars")
          .remove(files.map((f) => `${targetUserId}/${f.name}`));
      }
    } catch {
      // Non-fatal
    }

    // 2. Delete auth user (cascades profiles & related rows)
    const { error: deleteErr } =
      await admin.auth.admin.deleteUser(targetUserId);
    if (deleteErr) {
      return NextResponse.json(
        { ok: false, error: `Gagal menghapus user: ${deleteErr.message}` },
        { status: 500, headers: OPS_HEADERS }
      );
    }

    await logAdminAction(admin, {
      adminUserId: operator.id,
      action: "user_kill_permanent",
      targetType: "user",
      targetId: targetUserId,
      details: {
        email: targetProfile.email,
        fullName: targetProfile.full_name,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message: `Akun ${targetProfile.email} telah dihapus permanen.`,
      },
      { status: 200, headers: OPS_HEADERS }
    );
  }

  if (action === "update_limits") {
    let alinDailyLimit: number | null = null;
    if (
      body.alinDailyLimit !== null &&
      body.alinDailyLimit !== undefined &&
      String(body.alinDailyLimit).trim() !== ""
    ) {
      const parsed = Number(body.alinDailyLimit);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10000) {
        return NextResponse.json(
          {
            ok: false,
            error: "Limit harian Alin AI harus bilangan bulat 0–10000 atau kosong (default).",
          },
          { status: 400, headers: OPS_HEADERS }
        );
      }
      alinDailyLimit = parsed;
    }

    const waDisabled = Boolean(body.waDisabled);
    const pushDisabled = Boolean(body.pushDisabled);
    const devNotes =
      typeof body.devNotes === "string"
        ? body.devNotes.trim().slice(0, 500) || null
        : null;

    const { error: upsertErr } = await admin.from("user_controls").upsert(
      {
        user_id: targetUserId,
        alin_daily_limit: alinDailyLimit,
        wa_disabled: waDisabled,
        push_disabled: pushDisabled,
        dev_notes: devNotes,
        updated_at: nowIso,
      },
      { onConflict: "user_id" }
    );

    if (upsertErr) {
      return NextResponse.json(
        { ok: false, error: upsertErr.message },
        { status: 500, headers: OPS_HEADERS }
      );
    }

    await logAdminAction(admin, {
      adminUserId: operator.id,
      action: "user_update_limits",
      targetType: "user",
      targetId: targetUserId,
      details: {
        email: targetProfile.email,
        alinDailyLimit,
        waDisabled,
        pushDisabled,
        hasNotes: Boolean(devNotes),
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message: `Pembatasan untuk ${targetProfile.email} berhasil disimpan.`,
      },
      { status: 200, headers: OPS_HEADERS }
    );
  }

  return NextResponse.json(
    { ok: false, error: "Aksi tidak dikenali." },
    { status: 400, headers: OPS_HEADERS }
  );
}
