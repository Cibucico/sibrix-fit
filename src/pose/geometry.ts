import { type Landmark, type Pose, type Side, sideIndices } from './landmarks';

/** Angle at b (degrees, 0–180) formed by a-b-c, in the image plane. */
export function angle(a: Landmark, b: Landmark, c: Landmark): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const dot = v1x * v2x + v1y * v2y;
  const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (mag === 0) return 180;
  return (Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180) / Math.PI;
}

/** Angle (degrees) between the segment a->b and straight up. 0 = vertical, 90 = horizontal. */
export function angleFromVertical(a: Landmark, b: Landmark): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return (Math.atan2(Math.abs(dx), Math.abs(dy)) * 180) / Math.PI;
}

/**
 * Signed distance of p from the line a->c, normalised by the line length.
 * In image coordinates (y down), positive means p lies below the line.
 */
export function offsetFromLine(a: Landmark, p: Landmark, c: Landmark): number {
  const dx = c.x - a.x;
  const dy = c.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return 0;
  // Interpolate the line's y at p.x (for near-horizontal bodies) via projection.
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (len * len);
  const lineY = a.y + t * dy;
  const lineX = a.x + t * dx;
  const dist = Math.hypot(p.x - lineX, p.y - lineY) / len;
  return p.y >= lineY ? dist : -dist;
}

export function visible(pose: Pose, indices: readonly number[], min = 0.5): boolean {
  return indices.every((i) => (pose[i]?.visibility ?? 0) >= min);
}

/** Picks the side of the body the camera sees best. */
export function bestSide(pose: Pose): Side {
  const score = (s: Side) => {
    const ix = sideIndices(s);
    return [ix.shoulder, ix.hip, ix.knee, ix.ankle, ix.elbow].reduce((n, i) => n + (pose[i]?.visibility ?? 0), 0);
  };
  return score('left') >= score('right') ? 'left' : 'right';
}

/** Exponential moving average to steady jittery per-frame angles. */
export function createSmoother(alpha = 0.4) {
  let value: number | null = null;
  return {
    next(x: number): number {
      value = value === null ? x : value + alpha * (x - value);
      return value;
    },
    reset() {
      value = null;
    },
  };
}
