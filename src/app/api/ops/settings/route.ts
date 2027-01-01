import { NextRequest, NextResponse } from "next/server";
import {
  logAdminAction,
  OPS_HEADERS,
  requireOpsAdmin,
  verifyAdminActionPin,
} from "@/lib/ops/auth";
import { getAppSettings } from "@/lib/ops/controls";
import type { Json } from "@/lib/supabase/database.types";

export const dynamic = "force-dynamic";

interface SettingsPayload {
  maintenance_mode?: boolean;
  maintenance_message?: string;
  ai_global_enabled?: boolean;
  wa_global_enabled?: boolean;
  push_global_enabled?: boolean;
  pin?: string;
}

export async function POST(req: NextRequest) {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { user: operator, admin } = auth;

  let body: SettingsPayload;
  try {
    body = (await req.json()) as SettingsPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload tidak valid." },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  const pinCheck = await verifyAdminActionPin(
    admin,
    operator.id,
    body.pin,
    "settings:update"
  );
  if (!pinCheck.ok) {
    return NextResponse.json(
      { ok: false, error: pinCheck.error },
      { status: pinCheck.status, headers: OPS_HEADERS }
    );
  }

  const nowIso = new Date().toISOString();
  const rows: {
    key: string;
    value: NonNullable<Json>;
    updated_at: string;
    updated_by: string;
  }[] = [];

  if (typeof body.maintenance_mode === "boolean") {
    rows.push({
      key: "maintenance_mode",
      value: body.maintenance_mode,
      updated_at: nowIso,
      updated_by: operator.id,
    });
  }
  if (typeof body.maintenance_message === "string") {
    rows.push({
      key: "maintenance_message",
      value: body.maintenance_message.trim().slice(0, 280),
      updated_at: nowIso,
      updated_by: operator.id,
    });
  }
  if (typeof body.ai_global_enabled === "boolean") {
    rows.push({
      key: "ai_global_enabled",
      value: body.ai_global_enabled,
      updated_at: nowIso,
      updated_by: operator.id,
    });
  }
  if (typeof body.wa_global_enabled === "boolean") {
    rows.push({
      key: "wa_global_enabled",
      value: body.wa_global_enabled,
      updated_at: nowIso,
      updated_by: operator.id,
    });
  }
  if (typeof body.push_global_enabled === "boolean") {
    rows.push({
      key: "push_global_enabled",
      value: body.push_global_enabled,
      updated_at: nowIso,
      updated_by: operator.id,
    });
  }

  if (rows.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Tidak ada perubahan pengaturan yang dikirim." },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  const { error } = await admin
    .from("app_settings")
    .upsert(rows, { onConflict: "key" });

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500, headers: OPS_HEADERS }
    );
  }

  const updated = await getAppSettings(admin);

  await logAdminAction(admin, {
    adminUserId: operator.id,
    action: "settings_update",
    targetType: "app_settings",
    targetId: rows.map((r) => r.key).join(","),
    details: {
      changes: Object.fromEntries(rows.map((r) => [r.key, r.value])),
    },
  });

  return NextResponse.json(
    { ok: true, settings: updated },
    { status: 200, headers: OPS_HEADERS }
  );
}
