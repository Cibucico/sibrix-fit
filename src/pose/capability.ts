/** Phones below this much RAM get manual logging only (CLAUDE.md: 2–3 GB devices must run smoothly). */
export const MIN_RAM_BYTES = 3 * 1024 ** 3;
/** Below ~15 fps the cues lag behind the movement, so fall back. */
export const MAX_MEDIAN_INFERENCE_MS = 66;
/** Frames to measure before judging speed. */
export const WARMUP_FRAMES = 30;

export type CoachAvailability =
  | { available: true }
  | { available: false; reason: 'web' | 'flagOff' | 'notOptedIn' | 'noModule' | 'lowMemory' };

/** Whether to offer the camera coach on this device at all (before opening the camera). */
export function formCoachAvailability(input: {
  platform: string;
  /** Remote kill switch (app_config.form_coach.enabled). */
  remoteEnabled: boolean;
  /** The user switched on the beta in Profile. */
  optedIn: boolean;
  /** The native module is built into this app (not Expo Go / web). */
  moduleAvailable: boolean;
  totalMemoryBytes: number | null;
}): CoachAvailability {
  if (input.platform === 'web') return { available: false, reason: 'web' };
  if (!input.remoteEnabled) return { available: false, reason: 'flagOff' };
  if (!input.optedIn) return { available: false, reason: 'notOptedIn' };
  if (!input.moduleAvailable) return { available: false, reason: 'noModule' };
  if (input.totalMemoryBytes !== null && input.totalMemoryBytes < MIN_RAM_BYTES) {
    return { available: false, reason: 'lowMemory' };
  }
  return { available: true };
}

/** After warm-up, is detection too slow on this phone? */
export function isTooSlow(inferenceMs: readonly number[]): boolean {
  if (inferenceMs.length < WARMUP_FRAMES) return false;
  const recent = [...inferenceMs.slice(-WARMUP_FRAMES)].sort((a, b) => a - b);
  const median = recent[Math.floor(recent.length / 2)]!;
  return median > MAX_MEDIAN_INFERENCE_MS;
}
