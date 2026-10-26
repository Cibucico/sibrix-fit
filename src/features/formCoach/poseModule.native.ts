import { getSibrixPose, type SibrixPose } from 'react-native-sibrix-pose';

export type PoseDetector = SibrixPose;

/** The native detector, or null in Expo Go / builds without the module. */
export function getPoseDetector(): PoseDetector | null {
  return getSibrixPose();
}
