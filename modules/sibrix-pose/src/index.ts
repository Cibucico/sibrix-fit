import { NitroModules } from 'react-native-nitro-modules';

import type { SibrixPose } from './specs/SibrixPose.nitro';

export type { SibrixPose } from './specs/SibrixPose.nitro';

let instance: SibrixPose | null | undefined;

/**
 * The native pose detector, or null where it isn't built in (web, Expo Go).
 * Callers must treat null as "camera coach unavailable" and fall back to manual logging.
 */
export function getSibrixPose(): SibrixPose | null {
  if (instance !== undefined) return instance;
  try {
    instance = NitroModules.createHybridObject<SibrixPose>('SibrixPose');
  } catch {
    instance = null;
  }
  return instance;
}
