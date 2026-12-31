export interface FonnteSendOptions {
  target: string;
  message: string;
  /** Optional Fonnte server-side delay range, e.g. "2-5" seconds for anti-spam safety */
  delay?: string;
  /** Show typing indicator before sending (nice for 2-way webhook replies) */
  typing?: boolean;
}

export interface FonnteSendResult {
  ok: boolean;
  provider: "fonnte";
  normalizedTarget: string;
  messageId: string | null;
  detail?: string;
  error?: string;
  unconfigured?: boolean;
}

/**
 * Normalizes Indonesian or international phone numbers into pure international digits
 * (e.g. "0812-3456-7890" -> "6281234567890", "+62 812..." -> "62812...").
 */
export function normalizeWhatsAppNumber(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/[^0-9]/g, "");
  if (!digits) return "";

  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return digits;
  }
  if (hasPlus) {
    return digits;
  }
  // Local Indonesian number typed without leading 0 (e.g. 812xxxxxxxx)
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export function isValidWhatsAppNumber(raw?: string | null): boolean {
  const normalized = normalizeWhatsAppNumber(raw);
  return normalized.length >= 10 && normalized.length <= 15;
}

/**
 * Produces common stored formats for a phone number so Supabase lookups match
 * regardless of whether the user saved "0812...", "62812...", or "+62812...".
 */
export function getWhatsAppPhoneVariants(raw?: string | null): string[] {
  const normalized = normalizeWhatsAppNumber(raw);
  if (!normalized) return [];

  const variants = new Set<string>([normalized, `+${normalized}`]);
  if (normalized.startsWith("62")) {
    const local = `0${normalized.slice(2)}`;
    variants.add(local);
    variants.add(normalized.slice(2));
  }
  if (raw && raw.trim()) {
    variants.add(raw.trim());
  }
  return Array.from(variants);
}

export function isFonnteConfigured(): boolean {
  return Boolean(process.env.FONNTE_TOKEN?.trim());
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Sends a WhatsApp text message via Fonnte REST API (https://api.fonnte.com/send).
 * Never exposes FONNTE_TOKEN to client bundles.
 */
export async function sendFonnteMessage(
  options: FonnteSendOptions
): Promise<FonnteSendResult> {
  const normalizedTarget = normalizeWhatsAppNumber(options.target);
  if (!isValidWhatsAppNumber(normalizedTarget)) {
    return {
      ok: false,
      provider: "fonnte",
      normalizedTarget,
      messageId: null,
      error: "Nomor WhatsApp tidak valid.",
    };
  }

  const token = process.env.FONNTE_TOKEN?.trim();
  if (!token) {
    return {
      ok: false,
      provider: "fonnte",
      normalizedTarget,
      messageId: null,
      unconfigured: true,
      error: "FONNTE_TOKEN belum dikonfigurasi di server.",
    };
  }

  const form = new URLSearchParams();
  form.set("target", normalizedTarget);
  form.set("message", options.message);
  form.set("countryCode", normalizedTarget.startsWith("62") ? "62" : "0");
  if (options.delay) {
    form.set("delay", options.delay);
  }
  if (options.typing) {
    form.set("typing", "true");
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      signal: controller.signal,
    });

    const rawText = await res.text();
    let parsed: {
      status?: boolean;
      id?: string[] | string;
      detail?: string;
      reason?: string;
    } | null = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    if (!res.ok || parsed?.status === false) {
      return {
        ok: false,
        provider: "fonnte",
        normalizedTarget,
        messageId: null,
        detail: parsed?.detail,
        error:
          parsed?.reason ||
          parsed?.detail ||
          `Fonnte API HTTP ${res.status}`,
      };
    }

    const firstId = Array.isArray(parsed?.id)
      ? parsed.id[0] ?? null
      : typeof parsed?.id === "string"
      ? parsed.id
      : null;

    return {
      ok: true,
      provider: "fonnte",
      normalizedTarget,
      messageId: firstId,
      detail: parsed?.detail || "sent",
    };
  } catch (err) {
    const isAbort =
      err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      provider: "fonnte",
      normalizedTarget,
      messageId: null,
      error: isAbort
        ? "Koneksi ke Fonnte API timeout (12 detik)."
        : err instanceof Error
        ? err.message
        : "Gagal menghubungi Fonnte API.",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
