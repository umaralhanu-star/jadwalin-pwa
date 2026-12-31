/**
 * Lightweight Web Audio API micro-sound & haptic feedback engine.
 * - Zero audio file downloads (0ms latency, works 100% offline)
 * - Subtle, tactile, low-volume organic tones
 * - Enabled by default; toggleable in Settings & persisted in localStorage
 */

export type SoundEffect = "tap" | "check" | "message" | "soft";

let audioCtx: AudioContext | null = null;
let enabledState = true;
let lastPlayAt = 0;

export function setSoundEngineEnabled(enabled: boolean): void {
  enabledState = enabled;
}

export function isSoundEngineEnabled(): boolean {
  return enabledState;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function vibrateMicro(durationMs: number): void {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Ignore on unsupported devices or restricted permissions
    }
  }
}

export function playSound(effect: SoundEffect = "tap"): void {
  if (!enabledState) return;
  if (typeof window === "undefined") return;

  // Throttle rapid double-firing within 24ms
  const nowMs = performance.now();
  if (nowMs - lastPlayAt < 24) return;
  lastPlayAt = nowMs;

  if (effect === "tap") vibrateMicro(6);
  else if (effect === "check") vibrateMicro(10);

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    if (effect === "tap") {
      // Crisp, subtle wooden/glass tactile tick (~22ms)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.022);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.026);
      return;
    }

    if (effect === "check") {
      // Satisfying 2-note ascending micro-pop chime (~85ms)
      const notes = [
        { freq: 880, start: 0, dur: 0.045, peak: 0.07 },
        { freq: 1174.66, start: 0.036, dur: 0.065, peak: 0.08 },
      ];
      for (const n of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(n.freq, now + n.start);

        gain.gain.setValueAtTime(0.0001, now + n.start);
        gain.gain.linearRampToValueAtTime(n.peak, now + n.start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.005);
      }
      return;
    }

    if (effect === "message") {
      // Soft upward bubble pop (~45ms) for Alin AI messages
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.04);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.068, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    }

    // "soft": gentle downward tone for undo / close / delete
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.038);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.058, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.046);
  } catch {
    // Never interrupt user interaction on audio errors
  }
}
