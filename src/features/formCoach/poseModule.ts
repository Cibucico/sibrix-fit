// Web / fallback: the camera form coach needs the native pose module.
export type PoseDetector = { detect(frame: unknown): number[]; readonly lastInferenceMs: number };

export function getPoseDetector(): PoseDetector | null {
  return null;
}
