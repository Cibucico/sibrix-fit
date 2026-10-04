import * as Speech from 'expo-speech';
import { create } from 'zustand';

type VoiceState = { enabled: boolean; toggle: () => void };

export const useVoice = create<VoiceState>((set) => ({
  enabled: true,
  toggle: () =>
    set((s) => {
      if (s.enabled) Speech.stop();
      return { enabled: !s.enabled };
    }),
}));

/**
 * Speaks a cue, replacing whatever is being said. Speech is English (South
 * African voice) until each language's cues have human translations: the
 * on-screen text falls back to English for untranslated keys too.
 */
export function say(text: string): void {
  if (!useVoice.getState().enabled || !text.trim()) return;
  Speech.stop();
  Speech.speak(text, { language: 'en-ZA', rate: 1 });
}

export function stopVoice(): void {
  Speech.stop();
}

/** Picks a form tip for the set, cycling so each set hears a different one. */
export function tipFor(tips: readonly string[], setNumber: number): string {
  return tips.length ? tips[(setNumber - 1) % tips.length]! : '';
}
