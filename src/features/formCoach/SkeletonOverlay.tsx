import { StyleSheet, View } from 'react-native';

import { LM, type Pose } from '../../pose/landmarks';
import { colors } from '../../theme/tokens';

const BONES: [number, number][] = [
  [LM.leftShoulder, LM.rightShoulder],
  [LM.leftShoulder, LM.leftElbow],
  [LM.leftElbow, LM.leftWrist],
  [LM.rightShoulder, LM.rightElbow],
  [LM.rightElbow, LM.rightWrist],
  [LM.leftShoulder, LM.leftHip],
  [LM.rightShoulder, LM.rightHip],
  [LM.leftHip, LM.rightHip],
  [LM.leftHip, LM.leftKnee],
  [LM.leftKnee, LM.leftAnkle],
  [LM.rightHip, LM.rightKnee],
  [LM.rightKnee, LM.rightAnkle],
];

/**
 * Live skeleton drawn with plain Views (no canvas library), positioned over a
 * camera preview that uses resizeMode "contain" inside a box of the given size.
 */
export function SkeletonOverlay({ pose, width, height, frameAspect }: {
  pose: Pose | null;
  width: number;
  height: number;
  /** width / height of the upright frame */
  frameAspect: number;
}) {
  if (!pose || width === 0 || height === 0) return null;
  // Where the "contain"ed preview sits inside the box.
  const boxAspect = width / height;
  const w = frameAspect > boxAspect ? width : height * frameAspect;
  const h = frameAspect > boxAspect ? width / frameAspect : height;
  const ox = (width - w) / 2;
  const oy = (height - h) / 2;
  const at = (i: number) => ({ x: ox + pose[i]!.x * w, y: oy + pose[i]!.y * h, v: pose[i]!.visibility });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      {BONES.map(([a, b]) => {
        const p = at(a);
        const q = at(b);
        if (p.v < 0.5 || q.v < 0.5) return null;
        const len = Math.hypot(q.x - p.x, q.y - p.y);
        const deg = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
        return (
          <View
            key={`${a}-${b}`}
            style={[
              styles.bone,
              { left: (p.x + q.x) / 2 - len / 2, top: (p.y + q.y) / 2 - 2, width: len, transform: [{ rotate: `${deg}deg` }] },
            ]}
          />
        );
      })}
      {Object.values(LM).map((i) => {
        const p = at(i);
        return p.v < 0.5 ? null : <View key={i} style={[styles.joint, { left: p.x - 6, top: p.y - 6 }]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bone: { position: 'absolute', height: 4, borderRadius: 2, backgroundColor: colors.accent, opacity: 0.85 },
  joint: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: colors.text },
});
