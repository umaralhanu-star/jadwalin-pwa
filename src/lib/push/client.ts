"use client";

export type PushSupportState =
  | "unsupported"
  | "ios_install_required"
  | "denied"
  | "prompt"
  | "subscribed";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export function isPushApiAvailable(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window &&
    window.isSecureContext
  );
}

export async function getDevicePushState(): Promise<PushSupportState> {
  if (typeof window === "undefined") return "unsupported";

  if (isIosDevice() && !isStandalonePwa()) {
    return "ios_install_required";
  }

  if (!isPushApiAvailable()) {
    return "unsupported";
  }

  if (Notification.permission === "denied") {
    return "denied";
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub && Notification.permission === "granted") {
      return "subscribed";
    }
  } catch {
    // Ignore SW query failure
  }

  return "prompt";
}

export async function subscribeDevicePush(): Promise<{
  ok: boolean;
  state: PushSupportState;
  error?: string;
  errorEn?: string;
}> {
  if (isIosDevice() && !isStandalonePwa()) {
    return {
      ok: false,
      state: "ios_install_required",
      error:
        "Di iPhone/iPad, pasang Jadwalin ke Layar Utama (Add to Home Screen) terlebih dahulu untuk menyalakan notifikasi HP.",
      errorEn:
        "On iPhone/iPad, add Jadwalin to your Home Screen first to enable mobile push notifications.",
    };
  }

  if (!isPushApiAvailable()) {
    return {
      ok: false,
      state: "unsupported",
      error: "Browser ini belum mendukung Web Push Notification.",
      errorEn: "This browser does not support Web Push Notifications yet.",
    };
  }

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  if (!vapidPublicKey) {
    return {
      ok: false,
      state: "unsupported",
      error: "Kunci VAPID Web Push belum dikonfigurasi di server.",
      errorEn: "Web Push VAPID key is not configured on the server yet.",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      state: permission === "denied" ? "denied" : "prompt",
      error:
        permission === "denied"
          ? "Izin notifikasi diblokir. Aktifkan lewat Pengaturan Situs di browser HP-mu."
          : "Izin notifikasi belum disetujui.",
      errorEn:
        permission === "denied"
          ? "Notification permission is blocked. Enable it in your mobile browser site settings."
          : "Notification permission was not granted.",
    };
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }

    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return {
        ok: false,
        state: "prompt",
        error: "Gagal membaca kunci langganan push dari browser.",
        errorEn: "Failed to read push subscription keys from browser.",
      };
    }

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      }),
    });

    const body = (await res.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
      errorEn?: string;
    } | null;

    if (!res.ok || !body?.ok) {
      return {
        ok: false,
        state: "prompt",
        error: body?.error || "Gagal menyimpan langganan notifikasi ke server.",
        errorEn: body?.errorEn || "Failed to save notification subscription.",
      };
    }

    return { ok: true, state: "subscribed" };
  } catch (err) {
    return {
      ok: false,
      state: "prompt",
      error:
        err instanceof Error
          ? err.message
          : "Gagal mengaktifkan notifikasi HP.",
      errorEn:
        err instanceof Error
          ? err.message
          : "Failed to enable mobile push notifications.",
    };
  }
}

export async function unsubscribeDevicePush(): Promise<{ ok: boolean }> {
  if (!isPushApiAvailable()) return { ok: true };
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe().catch(() => {});
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      }).catch(() => {});
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function sendTestDevicePush(language: "id" | "en"): Promise<{
  ok: boolean;
  message?: string;
  error?: string;
}> {
  try {
    const res = await fetch("/api/push/send-test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language }),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      message?: string;
      messageEn?: string;
      error?: string;
      errorEn?: string;
    } | null;

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error:
          (language === "en" ? data?.errorEn || data?.error : data?.error) ||
          (language === "en"
            ? "Failed to send test push notification."
            : "Gagal mengirim uji notifikasi HP."),
      };
    }

    return {
      ok: true,
      message:
        (language === "en"
          ? data.messageEn || data.message
          : data.message) ||
        (language === "en"
          ? "Test notification sent to your device!"
          : "Notifikasi uji terkirim ke HP-mu!"),
    };
  } catch {
    return {
      ok: false,
      error:
        language === "en"
          ? "Network error while sending test notification."
          : "Koneksi gagal saat mengirim uji notifikasi.",
    };
  }
}
