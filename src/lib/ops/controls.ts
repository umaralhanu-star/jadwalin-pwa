import { createAdminClient } from "@/lib/supabase/admin";

export interface AppSettingsState {
  maintenance_mode: boolean;
  maintenance_message: string;
  ai_global_enabled: boolean;
  wa_global_enabled: boolean;
  push_global_enabled: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettingsState = {
  maintenance_mode: false,
  maintenance_message: "",
  ai_global_enabled: true,
  wa_global_enabled: true,
  push_global_enabled: true,
};

export interface UserControlState {
  is_banned: boolean;
  banned_reason: string | null;
  banned_at: string | null;
  force_logout_at: string | null;
  alin_daily_limit: number | null;
  wa_disabled: boolean;
  push_disabled: boolean;
  dev_notes: string | null;
}

export const DEFAULT_USER_CONTROL: UserControlState = {
  is_banned: false,
  banned_reason: null,
  banned_at: null,
  force_logout_at: null,
  alin_daily_limit: null,
  wa_disabled: false,
  push_disabled: false,
  dev_notes: null,
};

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

export async function getAppSettings(
  adminInput?: AdminClient | null
): Promise<AppSettingsState> {
  const admin = adminInput ?? createAdminClient();
  if (!admin) return { ...DEFAULT_APP_SETTINGS };

  const { data, error } = await admin
    .from("app_settings")
    .select("key, value");

  if (error || !data) return { ...DEFAULT_APP_SETTINGS };

  const state: AppSettingsState = { ...DEFAULT_APP_SETTINGS };
  for (const row of data) {
    if (row.key === "maintenance_mode" && typeof row.value === "boolean") {
      state.maintenance_mode = row.value;
    } else if (
      row.key === "maintenance_message" &&
      typeof row.value === "string"
    ) {
      state.maintenance_message = row.value;
    } else if (
      row.key === "ai_global_enabled" &&
      typeof row.value === "boolean"
    ) {
      state.ai_global_enabled = row.value;
    } else if (
      row.key === "wa_global_enabled" &&
      typeof row.value === "boolean"
    ) {
      state.wa_global_enabled = row.value;
    } else if (
      row.key === "push_global_enabled" &&
      typeof row.value === "boolean"
    ) {
      state.push_global_enabled = row.value;
    }
  }
  return state;
}

export async function getUserControl(
  userId: string,
  adminInput?: AdminClient | null
): Promise<UserControlState> {
  const admin = adminInput ?? createAdminClient();
  if (!admin || !userId) return { ...DEFAULT_USER_CONTROL };

  const { data, error } = await admin
    .from("user_controls")
    .select(
      "is_banned, banned_reason, banned_at, force_logout_at, alin_daily_limit, wa_disabled, push_disabled, dev_notes"
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) return { ...DEFAULT_USER_CONTROL };

  return {
    is_banned: Boolean(data.is_banned),
    banned_reason: data.banned_reason ?? null,
    banned_at: data.banned_at ?? null,
    force_logout_at: data.force_logout_at ?? null,
    alin_daily_limit:
      typeof data.alin_daily_limit === "number" ? data.alin_daily_limit : null,
    wa_disabled: Boolean(data.wa_disabled),
    push_disabled: Boolean(data.push_disabled),
    dev_notes: data.dev_notes ?? null,
  };
}

export async function getRestrictedUserIds(
  feature: "wa" | "push",
  adminInput?: AdminClient | null
): Promise<Set<string>> {
  const admin = adminInput ?? createAdminClient();
  if (!admin) return new Set();

  const filterCol = feature === "wa" ? "wa_disabled" : "push_disabled";
  const { data } = await admin
    .from("user_controls")
    .select("user_id")
    .or(`is_banned.eq.true,${filterCol}.eq.true`);

  return new Set((data || []).map((r) => r.user_id));
}

export async function getUserAlinCountTodayWib(
  userId: string,
  adminInput?: AdminClient | null
): Promise<number> {
  const admin = adminInput ?? createAdminClient();
  if (!admin) return 0;

  // Compute start of today in Asia/Jakarta (UTC+7)
  const now = new Date();
  const wibDateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const startOfDayIso = `${wibDateStr}T00:00:00+07:00`;

  const { count } = await admin
    .from("alin_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("role", "user")
    .gte("created_at", startOfDayIso);

  return count ?? 0;
}

export function isSessionKilled(
  control: UserControlState,
  lastSignInAt: string | null | undefined
): boolean {
  if (!control.force_logout_at || !lastSignInAt) return false;
  const forceMs = Date.parse(control.force_logout_at);
  const signInMs = Date.parse(lastSignInAt);
  return Number.isFinite(forceMs) && Number.isFinite(signInMs) && forceMs > signInMs;
}
