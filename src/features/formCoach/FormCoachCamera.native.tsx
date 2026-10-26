import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, useFrameOutput } from 'react-native-vision-camera';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { createAnalyzer, type AnalyzerOutput } from '../../pose/analyzer';
import { isTooSlow } from '../../pose/capability';
import type { Pose } from '../../pose/landmarks';
import type { PoseMove } from '../../pose/moves';
import { decodePose, type FrameOrientation } from '../../pose/orient';
import { feedback } from '../../theme/feedback';
import { colors, radius, space } from '../../theme/tokens';
import { say } from '../workout/voice';
import { getPoseDetector } from './poseModule';
import { SkeletonOverlay } from './SkeletonOverlay';
import type { FormCoachCameraProps } from './types';

/**
 * Camera form coach. Frames are analysed in place by the native detector on
 * the frame-processor thread and released immediately; only landmark numbers
 * reach JavaScript. Nothing is recorded, stored or uploaded.
 */
export function FormCoachCamera({ move, exerciseName, onDone, onUnavailable }: FormCoachCameraProps) {
  const { t } = useTranslation();
  const permission = useCameraPermission();
  const device = useCameraDevice('front');
  const detector = useMemo(() => getPoseDetector(), []);
  const analyzer = useMemo(() => createAnalyzer(move as PoseMove), [move]);
  const timings = useRef<number[]>([]);
  const [state, setState] = useState<AnalyzerOutput>({ reps: 0, holdSeconds: 0, phase: 'lost', cue: null });
  const [lastCue, setLastCue] = useState<string | null>(null);
  const [pose, setPose] = useState<Pose | null>(null);
  const [aspect, setAspect] = useState(3 / 4);
  const [box, setBox] = useState({ width: 0, height: 0 });

  const handle = (flat: number[], orientation: FrameOrientation, mirrored: boolean, ms: number, w: number, h: number) => {
    timings.current.push(ms);
    if (isTooSlow(timings.current)) {
      onUnavailable('tooSlow');
      return;
    }
    const upright = decodePose(flat, orientation, mirrored);
    const sideways = orientation === 'left' || orientation === 'right';
    setAspect(sideways ? h / w : w / h);
    setPose(upright);
    const out = analyzer.update(upright, Date.now());
    if (out.reps > state.reps) feedback('tap');
    if (out.cue) {
      const text = t(`pose.cues.${out.cue}`);
      setLastCue(text);
      say(text);
    }
    setState(out);
  };

  const frameOutput = useFrameOutput({
    pixelFormat: 'yuv',
    dropFramesWhileBusy: true,
    onFrame(frame) {
      'worklet';
      if (!detector) {
        frame.dispose();
        return;
      }
      const flat = detector.detect(frame);
      const orientation = frame.orientation;
      const mirrored = frame.isMirrored;
      const { width, height } = frame;
      const ms = detector.lastInferenceMs;
      frame.dispose();
      scheduleOnRN(handle, flat, orientation, mirrored, ms, width, height);
    },
  });

  if (!permission.hasPermission) {
    return (
      <View style={styles.center}>
        <AppText style={styles.centerText}>{t('pose.permission')}</AppText>
        {permission.canRequestPermission ? (
          <Button label={t('pose.allowCamera')} onPress={() => void permission.requestPermission()} />
        ) : (
          <AppText tone="muted">{t('pose.permissionDenied')}</AppText>
        )}
      </View>
    );
  }
  if (!device || !detector) {
    return (
      <View style={styles.center}>
        <AppText tone="muted">{t('pose.unavailable')}</AppText>
      </View>
    );
  }

  const isHold = move === 'forearm-plank';
  return (
    <View style={styles.flex}>
      <View
        style={styles.preview}
        onLayout={(e: LayoutChangeEvent) => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
        accessible
        accessibilityLabel={t('pose.previewLabel')}
      >
        <Camera style={StyleSheet.absoluteFill} device={device} isActive outputs={[frameOutput]} resizeMode="contain" />
        <SkeletonOverlay pose={pose} width={box.width} height={box.height} frameAspect={aspect} />
      </View>
      <View style={styles.panel}>
        <AppText variant="heading">{exerciseName}</AppText>
        <AppText style={styles.count} accessibilityLiveRegion="polite">
          {isHold ? t('pose.seconds', { count: state.holdSeconds }) : t('pose.reps', { count: state.reps })}
        </AppText>
        <AppText tone={state.phase === 'lost' ? 'warning' : 'accent'} accessibilityLiveRegion="polite">
          {state.phase === 'lost' ? t('pose.cues.stepIntoFrame') : (lastCue ?? t('pose.tracking'))}
        </AppText>
        <AppText variant="caption" tone="muted">
          {t('pose.privacy')}
        </AppText>
        <Button label={t('pose.done')} onPress={() => onDone({ reps: state.reps, seconds: state.holdSeconds })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  preview: { flex: 1, backgroundColor: '#000000', borderRadius: radius.lg, overflow: 'hidden' },
  panel: { padding: space.lg, gap: space.sm, backgroundColor: colors.bg },
  count: { fontSize: 56, lineHeight: 64, fontWeight: '800', color: colors.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl },
  centerText: { textAlign: 'center' },
});
