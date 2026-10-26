import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { type CoachAvailability, formCoachAvailability } from '../../pose/capability';
import { useAppConfig, useBetaFormCoach } from '../settings/hooks';
import { getPoseDetector } from './poseModule';

/** Whether the camera form coach can be offered on this phone right now. */
export function useFormCoachAvailability(): CoachAvailability {
  const { data: config } = useAppConfig();
  const beta = useBetaFormCoach();
  return formCoachAvailability({
    platform: Platform.OS,
    remoteEnabled: config?.formCoachEnabled ?? true,
    optedIn: beta.enabled,
    moduleAvailable: Platform.OS !== 'web' && getPoseDetector() !== null,
    totalMemoryBytes: Device.totalMemory ?? null,
  });
}

/** Reps / hold time counted by the camera, handed back to the workout player. */
type Result = { exerciseId: string; reps: number; seconds: number };
type ResultStore = { result: Result | null; set: (r: Result) => void; take: (exerciseId: string) => Result | null };

export const useFormCoachResult = create<ResultStore>((set, get) => ({
  result: null,
  set: (result) => set({ result }),
  take: (exerciseId) => {
    const r = get().result;
    if (!r || r.exerciseId !== exerciseId) return null;
    set({ result: null });
    return r;
  },
}));
