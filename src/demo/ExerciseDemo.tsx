import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedProps,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { BUILDS, type DemoGender, STUDIO } from './characters';
import {
  type DemoMove,
  drawFigure,
  drawFront,
  drawGhost,
  type Fault,
  type FigureFrame,
  LAYERS,
  type LayerKey,
  motionTrail,
  moveBounds,
  type MuscleFocus,
} from './rig';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Still frames show the bottom of the rep: the position that teaches the most. */
export const STILL_PHASE = 0.45;
const EMPTY = 'M0 0';

const NEAR = 'url(#sfNear)';
const FAR = 'url(#sfFar)';

/** How each layer is painted. Muscle layers glow brighter as the rep works harder. */
const PAINT: Record<LayerKey, { fill: string; glow?: [number, number]; opacity?: number }> = {
  shadow: { fill: 'url(#sfShadow)' },
  mat: { fill: STUDIO.mat },
  farProp: { fill: STUDIO.prop },
  farArm: { fill: FAR },
  farLeg: { fill: FAR },
  farMuscle: { fill: STUDIO.muscleMain, glow: [0.2, 0.35] },
  hair: { fill: STUDIO.hair },
  torso: { fill: NEAR },
  torsoSupport: { fill: STUDIO.muscleSupport, glow: [0.35, 0.45] },
  torsoMain: { fill: STUDIO.muscleMain, glow: [0.45, 0.55] },
  head: { fill: NEAR },
  nearLeg: { fill: NEAR },
  nearArm: { fill: NEAR },
  shine: { fill: STUDIO.shine, opacity: 0.4 },
  limbSupport: { fill: STUDIO.muscleSupport, glow: [0.35, 0.45] },
  limbMain: { fill: STUDIO.muscleMain, glow: [0.45, 0.55] },
  nearProp: { fill: STUDIO.propNear },
  flag: { fill: STUDIO.flag, opacity: 0.2 },
};

type Props = {
  move: DemoMove;
  gender: DemoGender;
  /** Muscles to light up. */
  focus?: MuscleFocus | null;
  /** Play a common mistake instead of good form (with the good form as a ghost). */
  fault?: Fault | null;
  /** Loop the rep (default). Off, or with reduced motion, shows one still frame. */
  playing?: boolean;
  /** Draw the path of the main moving joint. */
  trail?: boolean;
};

function useStage(move: DemoMove, gender: DemoGender, fault: Fault | null, focus: MuscleFocus | null) {
  return useMemo(() => {
    const build = BUILDS[gender];
    const box = moveBounds(move, build, fault);
    const sample = drawFigure(move, build, STILL_PHASE, fault, focus);
    const halfway = drawFigure(move, build, 0.7, fault, focus);
    // Skip layers this move never draws (no equipment, no bun…).
    const layers = LAYERS.filter((k) => sample.d[k] !== '' || halfway.d[k] !== '' || k === 'shadow');
    const w = box.x1 - box.x0;
    const h = box.y1 - box.y0;
    return {
      build,
      box,
      layers,
      w,
      h,
      viewBox: `${box.x0} ${-box.y1} ${w} ${h}`,
      trail: motionTrail(move, build),
    };
  }, [move, gender, fault, focus]);
}

type Stage = ReturnType<typeof useStage>;

/** Lighting, floor and gradients shared by every frame. */
function StageBackdrop({ stage }: { stage: Stage }) {
  const { box, w, h } = stage;
  const cx = (box.x0 + box.x1) / 2;
  const cy = -box.y1 / 2;
  return (
    <>
      <Defs>
        <RadialGradient id="sfStage" cx={cx} cy={cy} r={Math.max(w, h) * 0.75} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={STUDIO.stageCenter} />
          <Stop offset="1" stopColor={STUDIO.stageEdge} />
        </RadialGradient>
        <LinearGradient id="sfNear" x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor={STUDIO.bodyTop} />
          <Stop offset="1" stopColor={STUDIO.bodyBottom} />
        </LinearGradient>
        <LinearGradient id="sfFar" x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor={STUDIO.farTop} />
          <Stop offset="1" stopColor={STUDIO.farBottom} />
        </LinearGradient>
        <RadialGradient id="sfShadow" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={box.x0 - w} y={-box.y1 - h} width={w * 3} height={h * 3} fill="url(#sfStage)" />
      <Rect x={box.x0 - w} y={0} width={w * 3} height={h} fill={STUDIO.floor} />
    </>
  );
}

/** A coach performing the move on a loop: a side view, drawn as vectors (works offline, no video data). */
export const ExerciseDemo = memo(function ExerciseDemo({
  move,
  gender,
  focus = null,
  fault = null,
  playing = true,
  trail = true,
}: Props) {
  const stage = useStage(move, gender, fault, focus);
  const reduced = useReducedMotion();
  const animate = playing && !reduced;
  const phase = useSharedValue(STILL_PHASE);
  const duration = move.duration / (fault?.speed ?? 1);

  useEffect(() => {
    if (!animate) {
      cancelAnimation(phase);
      phase.set(STILL_PHASE);
      return;
    }
    phase.set(0);
    phase.set(withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(phase);
  }, [animate, duration, phase]);

  const build = stage.build;
  const frame = useDerivedValue(() => drawFigure(move, build, phase.get(), fault, focus));
  const ghost = useDerivedValue(() => (fault ? drawGhost(move, build, phase.get()) : EMPTY));
  const front = fault?.front === 'knees';

  return (
    <View style={styles.fill}>
      <Svg width="100%" height="100%" viewBox={stage.viewBox} preserveAspectRatio="xMidYMax meet">
        <StageBackdrop stage={stage} />
        {stage.trail && !fault && trail ? (
          <Path d={stage.trail} stroke={STUDIO.trail} strokeWidth={1.4} strokeDasharray="3 4" strokeOpacity={0.7} fill="none" />
        ) : null}
        {fault ? <GhostLayer d={ghost} /> : null}
        {stage.layers.map((k) => (
          <Layer key={k} name={k} frame={frame} phase={phase} />
        ))}
      </Svg>
      {front ? <FrontInset frame={frame} /> : null}
    </View>
  );
});

function Layer({ name, frame, phase }: { name: LayerKey; frame: SharedValue<FigureFrame>; phase: SharedValue<number> }) {
  const paint = PAINT[name];
  const isFlag = name === 'flag';
  const animatedProps = useAnimatedProps(() => {
    const f = frame.get();
    const glow = paint.glow;
    const opacity = glow ? glow[0] + glow[1] * f.effort : (paint.opacity ?? 1);
    // The fault marker pulses so the eye finds it.
    const pulse = isFlag ? 0.55 + 0.45 * Math.abs(Math.sin(phase.get() * Math.PI * 4)) : 1;
    return { d: f.d[name] || EMPTY, fillOpacity: opacity, strokeOpacity: pulse };
  });
  return (
    <AnimatedPath
      animatedProps={animatedProps}
      fill={paint.fill}
      stroke={isFlag ? STUDIO.flag : undefined}
      strokeWidth={isFlag ? 2.2 : undefined}
    />
  );
}

function GhostLayer({ d }: { d: SharedValue<string> }) {
  const animatedProps = useAnimatedProps(() => ({ d: d.get() }));
  return <AnimatedPath animatedProps={animatedProps} fill={STUDIO.ghost} fillOpacity={0.16} stroke={STUDIO.ghost} strokeOpacity={0.55} strokeWidth={0.8} />;
}

/** Face-on view for knees caving in: good tracking as a ghost, the fault in front. */
function FrontInset({ frame }: { frame: SharedValue<FigureFrame> }) {
  const good = useDerivedValue(() => drawFront(frame.get().effort, false).body);
  const bad = useDerivedValue(() => drawFront(frame.get().effort, true));
  const goodProps = useAnimatedProps(() => ({ d: good.get() }));
  const badProps = useAnimatedProps(() => ({ d: bad.get().body }));
  const flagProps = useAnimatedProps(() => ({ d: bad.get().flag || EMPTY }));
  return (
    <View style={styles.inset} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="-40 -170 80 182" preserveAspectRatio="xMidYMax meet">
        <Rect x={-40} y={-170} width={80} height={182} fill={STUDIO.stageEdge} />
        <Rect x={-40} y={0} width={80} height={12} fill={STUDIO.floor} />
        <AnimatedPath animatedProps={goodProps} fill={STUDIO.ghost} fillOpacity={0.14} stroke={STUDIO.ghost} strokeOpacity={0.5} strokeWidth={0.8} />
        <AnimatedPath animatedProps={badProps} fill={STUDIO.farTop} />
        <AnimatedPath animatedProps={flagProps} fill={STUDIO.flag} fillOpacity={0.2} stroke={STUDIO.flag} strokeWidth={2} />
      </Svg>
    </View>
  );
}

/** One frame, no animation: cheap enough for every row of a list. */
export const DemoStill = memo(function DemoStill({
  move,
  gender,
  focus = null,
}: {
  move: DemoMove;
  gender: DemoGender;
  focus?: MuscleFocus | null;
}) {
  const stage = useStage(move, gender, null, focus);
  const frame = useMemo(() => drawFigure(move, stage.build, STILL_PHASE, null, focus), [move, stage, focus]);
  return (
    <Svg width="100%" height="100%" viewBox={stage.viewBox} preserveAspectRatio="xMidYMax meet">
      <StageBackdrop stage={stage} />
      {stage.layers.map((k) => {
        const paint = PAINT[k];
        const opacity = paint.glow ? paint.glow[0] + paint.glow[1] : (paint.opacity ?? 1);
        return <Path key={k} d={frame.d[k] || EMPTY} fill={paint.fill} fillOpacity={opacity} />;
      })}
    </Svg>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  inset: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    height: '80%',
    aspectRatio: 80 / 182,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: STUDIO.flag,
  },
});
