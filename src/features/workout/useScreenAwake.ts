import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';

const TAG = 'sibrix-workout';

/**
 * Keeps the screen on during a workout. Best effort: browsers may refuse or
 * not have finished acquiring the wake lock, which must never crash the player.
 */
export function useScreenAwake(): void {
  useEffect(() => {
    let active = false;
    activateKeepAwakeAsync(TAG)
      .then(() => {
        active = true;
      })
      .catch(() => undefined);
    return () => {
      if (!active) return;
      Promise.resolve()
        .then(() => deactivateKeepAwake(TAG))
        .catch(() => undefined);
    };
  }, []);
}
