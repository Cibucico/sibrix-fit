import { LANDMARK_COUNT, type Landmark, type Pose } from './landmarks';

export type FrameOrientation = 'up' | 'right' | 'down' | 'left';

/**
 * Decodes the native detector's flat output (33 × [x, y, z, visibility], in the
 * frame buffer's own orientation) into an upright pose, so "down" in the pose
 * is down in the real world. Returns null when no person was found.
 *
 * `orientation` is the frame's VisionCamera orientation: the rotation needed to
 * show the buffer upright. `mirrored` flips x (front camera) so left stays left.
 */
export function decodePose(flat: readonly number[], orientation: FrameOrientation, mirrored: boolean): Pose | null {
  if (flat.length < LANDMARK_COUNT * 4) return null;
  const out: Landmark[] = [];
  for (let i = 0; i < LANDMARK_COUNT; i++) {
    const x = flat[i * 4]!;
    const y = flat[i * 4 + 1]!;
    let ux: number;
    let uy: number;
    switch (orientation) {
      case 'up':
        [ux, uy] = [x, y];
        break;
      case 'right': // buffer needs a 90° clockwise turn
        [ux, uy] = [1 - y, x];
        break;
      case 'down':
        [ux, uy] = [1 - x, 1 - y];
        break;
      case 'left': // 90° counter-clockwise
        [ux, uy] = [y, 1 - x];
        break;
    }
    out.push({ x: mirrored ? 1 - ux : ux, y: uy, z: flat[i * 4 + 2]!, visibility: flat[i * 4 + 3]! });
  }
  return out;
}
