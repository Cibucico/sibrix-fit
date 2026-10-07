/**
 * MediaPipe Pose Landmarker output: 33 landmarks, x/y normalised to the image
 * (0–1, y grows downward), z relative depth, visibility 0–1.
 * Only the numbers ever leave the native layer — never camera frames.
 */
export type Landmark = { x: number; y: number; z: number; visibility: number };
export type Pose = readonly Landmark[];

export const LM = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

export const LANDMARK_COUNT = 33;

export type Side = 'left' | 'right';

export function sideIndices(side: Side) {
  return side === 'left'
    ? { shoulder: LM.leftShoulder, elbow: LM.leftElbow, wrist: LM.leftWrist, hip: LM.leftHip, knee: LM.leftKnee, ankle: LM.leftAnkle }
    : { shoulder: LM.rightShoulder, elbow: LM.rightElbow, wrist: LM.rightWrist, hip: LM.rightHip, knee: LM.rightKnee, ankle: LM.rightAnkle };
}
