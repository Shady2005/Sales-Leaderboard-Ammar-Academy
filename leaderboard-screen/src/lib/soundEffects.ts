const SOUND_STORAGE_KEY = "aa.leaderboard.soundEnabled.v1";

type AudioContextCtor = typeof AudioContext;

let sharedCtx: AudioContext | null = null;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function getOrCreateContext(): AudioContext | null {
  if (sharedCtx && sharedCtx.state !== "closed") {
    return sharedCtx;
  }
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  try {
    sharedCtx = new Ctor();
    return sharedCtx;
  } catch {
    return null;
  }
}

/** Safely reads persisted sound preference from localStorage (defaults to false). */
export function loadSoundEnabled(storage?: Pick<Storage, "getItem">): boolean {
  try {
    const store = storage ?? window.localStorage;
    return store.getItem(SOUND_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

/** Safely persists sound preference to localStorage (never throws). */
export function saveSoundEnabled(
  enabled: boolean,
  storage?: Pick<Storage, "setItem">,
): void {
  try {
    const store = storage ?? window.localStorage;
    store.setItem(SOUND_STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore restricted storage environments.
  }
}

/**
 * Unlocks / resumes the Web Audio API context from a user gesture (e.g., Sound Toggle click).
 * Returns true when audio is ready to play.
 */
export async function unlockAudio(): Promise<boolean> {
  const ctx = getOrCreateContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    return ctx.state === "running";
  } catch {
    return false;
  }
}

interface ToneSpec {
  freq: number;
  startOffset: number;
  duration: number;
  type: OscillatorType;
  peakGain: number;
}

function scheduleTones(tones: readonly ToneSpec[]): boolean {
  const ctx = getOrCreateContext();
  if (!ctx) return false;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
  if (ctx.state !== "running") {
    return false;
  }

  const now = ctx.currentTime + 0.015;
  for (const tone of tones) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = tone.type;
    osc.frequency.setValueAtTime(tone.freq, now + tone.startOffset);

    const start = now + tone.startOffset;
    const attackEnd = start + 0.018;
    const end = start + tone.duration;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(tone.peakGain, attackEnd);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };

    osc.start(start);
    osc.stop(end + 0.02);
  }
  return true;
}

/**
 * Soft, pleasant 2-note chime played once per poll when an agent's sales_count increases
 * without changing rank.
 */
export function playNewSaleChime(): boolean {
  return scheduleTones([
    { freq: 587.33, startOffset: 0.0, duration: 0.28, type: "sine", peakGain: 0.12 }, // D5
    { freq: 880.0, startOffset: 0.13, duration: 0.42, type: "sine", peakGain: 0.14 }, // A5
    { freq: 1760.0, startOffset: 0.13, duration: 0.26, type: "triangle", peakGain: 0.03 }, // subtle sparkle
  ]);
}

/**
 * Short, upbeat 4-note rising celebration fanfare played once per poll when an agent
 * moves up to a higher rank (rank < previous_rank).
 */
export function playRankUpCelebration(): boolean {
  return scheduleTones([
    { freq: 523.25, startOffset: 0.0, duration: 0.16, type: "triangle", peakGain: 0.14 }, // C5
    { freq: 659.25, startOffset: 0.11, duration: 0.16, type: "triangle", peakGain: 0.15 }, // E5
    { freq: 783.99, startOffset: 0.22, duration: 0.18, type: "triangle", peakGain: 0.16 }, // G5
    { freq: 1046.5, startOffset: 0.34, duration: 0.52, type: "triangle", peakGain: 0.18 }, // C6
    { freq: 1046.5, startOffset: 0.34, duration: 0.52, type: "sine", peakGain: 0.12 }, // C6 warmth
    { freq: 1318.51, startOffset: 0.38, duration: 0.46, type: "sine", peakGain: 0.06 }, // E6 shimmer
  ]);
}
