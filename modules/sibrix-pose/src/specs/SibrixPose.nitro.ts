import type { HybridObject } from 'react-native-nitro-modules';
import type { Frame } from 'react-native-vision-camera';

/**
 * MediaPipe Pose Landmarker (lite model) running on the device.
 * Privacy: the frame is read in place and released; only landmark numbers
 * are returned to JavaScript. Nothing is stored or uploaded.
 */
export interface SibrixPose extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Detects one person in the frame. Returns 33 × 4 numbers
   * (x, y, z, visibility per landmark, x/y normalised 0–1 in the frame
   * buffer's own orientation), or an empty array when nobody is found.
   */
  detect(frame: Frame): number[];
  /** Duration of the last detect() call in milliseconds (weak-device fallback). */
  readonly lastInferenceMs: number;
}
