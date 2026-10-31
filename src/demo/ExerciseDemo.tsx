import { memo, useEffect, useId, useMemo } from 'react';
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

import { BUILDS, type DemoGender, OUTFITS, type Shade, STUDIO } from './characters';
import type { Demo } from './moves';
import { bounds3D, drawFigure3D, type Frame3D, type Layer3D, LAYERS_3D } from './rig3d';
import {
  BAR_KG,
  type Build,
  type DemoMove,
  drawFigure,
  drawFront,
  drawFrontFigure,
  drawGhost,
  type Fault,
  type FigureFrame,
  type FrontFault,
  type FrontMove,
  type FrontPaths,
  frontBounds,
  LAYERS,
  type LayerKey,
  MAX_PLATES,
  motionTrail,
  moveBounds,
  type MuscleFocus,
  PLATES,
  platesFor,
  withoutWeights,
} from './rig';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Still frames show the bottom of the rep: the position that teaches the most. */
export const STILL_PHASE = 0.45;
const EMPTY = 'M0 0';

type Paint = { fill: string; glow?: readonly [number, number]; opacity?: number };

/** Gradient fill reference. Each drawing has its own id prefix: on web, hidden screens stay
 * mounted, and a shared id defined inside a hidden SVG paints nothing. */
const g = (id: string, name: string) => `url(#${id}-${name})`;

function useSvgId() {
  return `sf${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

/** How each layer is painted for a coach. Muscle layers glow brighter as the rep works harder. */
function paintFor(gender: DemoGender, id: string): Record<LayerKey, Paint> {
  const o = OUTFITS[gender];
  return {
    shadow: { fill: g(id, 'shadow') },
    scene: { fill: STUDIO.scene },
    farProp: { fill: STUDIO.prop },
    farArm: { fill: g(id, 'skinFar') },
    farSleeve: { fill: g(id, 'topFar') },
    farLeg: { fill: g(id, 'skinFar') },
    farLegCover: { fill: g(id, 'bottomFar') },
    farShoe: { fill: g(id, 'shoeFar') },
    farSole: { fill: STUDIO.sole },
    farMuscle: { fill: STUDIO.muscleMain, glow: [0.15, 0.3] },
    bun: { fill: o.hair },
    neck: { fill: g(id, 'skin') },
    torso: { fill: g(id, 'top') },
    hips: { fill: g(id, 'bottom') },
    torsoSupport: { fill: STUDIO.muscleSupport, glow: [0.25, 0.4] },
    torsoMain: { fill: STUDIO.muscleMain, glow: [0.3, 0.5] },
    head: { fill: g(id, 'skin') },
    ear: { fill: o.skinFar[0] },
    face: { fill: o.features },
    hairTop: { fill: o.hair },
    nearLeg: { fill: g(id, 'skin') },
    nearLegCover: { fill: g(id, 'bottom') },
    nearShoe: { fill: g(id, 'shoe') },
    nearSole: { fill: STUDIO.sole },
    nearArm: { fill: g(id, 'skin') },
    nearSleeve: { fill: g(id, 'top') },
    shine: { fill: STUDIO.shine, opacity: 0.22 },
    limbSupport: { fill: STUDIO.muscleSupport, glow: [0.25, 0.4] },
    limbMain: { fill: STUDIO.muscleMain, glow: [0.3, 0.5] },
    nearProp: { fill: STUDIO.propNear },
    flag: { fill: STUDIO.flag, opacity: 0.2 },
  };
}


function plateColor(kg: number) {
  return PLATES.find((p) => p.kg === kg)?.color ?? STUDIO.propNear;
}

type Box = { x0: number; x1: number; y0: number; y1: number };

function Gradient({ id, shade }: { id: string; shade: Shade }) {
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="0.3" y2="1">
      <Stop offset="0" stopColor={shade[0]} />
      <Stop offset="1" stopColor={shade[1]} />
    </LinearGradient>
  );
}

/** Lighting, floor and the coach's materials. */
function Backdrop({ box, gender, id }: { box: Box; gender: DemoGender; id: string }) {
  const w = box.x1 - box.x0;
  const h = box.y1 - box.y0;
  const o = OUTFITS[gender];
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}-stage`} cx={(box.x0 + box.x1) / 2} cy={-box.y1 / 2} r={Math.max(w, h) * 0.75} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={STUDIO.stageCenter} />
          <Stop offset="1" stopColor={STUDIO.stageEdge} />
        </RadialGradient>
        <RadialGradient id={`${id}-shadow`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0} />
        </RadialGradient>
        <Gradient id={`${id}-skin`} shade={o.skin} />
        <Gradient id={`${id}-skinFar`} shade={o.skinFar} />
        <Gradient id={`${id}-top`} shade={o.top} />
        <Gradient id={`${id}-topFar`} shade={o.topFar} />
        <Gradient id={`${id}-bottom`} shade={o.bottom} />
        <Gradient id={`${id}-bottomFar`} shade={o.bottomFar} />
        <Gradient id={`${id}-shoe`} shade={STUDIO.shoe} />
        <Gradient id={`${id}-shoeFar`} shade={STUDIO.shoeFar} />
      </Defs>
      <Rect x={box.x0 - w} y={-box.y1 - h} width={w * 3} height={h * 3} fill={g(id, 'stage')} />
      <Rect x={box.x0 - w} y={0} width={w * 3} height={h} fill={STUDIO.floor} />
    </>
  );
}

/** Drives `phase` round 0→1 once per rep, or holds the still frame. */
function usePhase(duration: number, playing: boolean) {
  const reduced = useReducedMotion();
  const animate = playing && !reduced;
  const phase = useSharedValue(STILL_PHASE);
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
  return phase;
}

type Props = {
  demo: Demo;
  gender: DemoGender;
  /** Muscles to light up. */
  focus?: MuscleFocus | null;
  /** Act out common mistake number `mistake` (good form shows as a ghost). */
  mistake?: number | null;
  /** Barbell plates per side (heaviest first). */
  plates?: readonly number[] | null;
  /** Dumbbell weight per hand, kg. */
  dumbbellKg?: number | null;
  /** Show the weights (bar, plates, dumbbells). Off: the movement on its own. */
  weights?: boolean;
  /** Loop the rep (default). Off, or with reduced motion, shows one still frame. */
  playing?: boolean;
  /** Playback speed (0.5 = half speed, to study the movement). */
  speed?: number;
  /** 360° view: the camera angle around the coach, degrees (null = classic side view). */
  yaw?: SharedValue<number> | null;
};

/** A coach performing the move on a loop, drawn as vectors (works offline, no video data). */
export const ExerciseDemo = memo(function ExerciseDemo({
  demo,
  gender,
  focus = null,
  mistake = null,
  plates = null,
  dumbbellKg = null,
  weights = true,
  playing = true,
  speed = 1,
  yaw = null,
}: Props) {
  if (yaw && demo.kind === 'side') {
    const fault = mistake === null ? null : (demo.faults[mistake] ?? null);
    return (
      <TurntableDemo
        move={demo.move}
        gender={gender}
        fault={fault}
        barPlates={plates}
        weights={weights}
        playing={playing}
        speed={speed}
        yaw={yaw}
      />
    );
  }
  if (demo.kind === 'front') {
    const fault = mistake === null ? null : (demo.faults[mistake] ?? null);
    return <FrontDemo move={demo.move} gender={gender} fault={fault} playing={playing} speed={speed} />;
  }
  const fault = mistake === null ? null : (demo.faults[mistake] ?? null);
  return (
    <SideDemo
      move={demo.move}
      gender={gender}
      focus={focus}
      fault={fault}
      barPlates={plates}
      dumbbellKg={dumbbellKg}
      weights={weights}
      playing={playing}
      speed={speed}
    />
  );
});

function SideDemo({
  move: loadedMove,
  gender,
  focus,
  fault,
  barPlates,
  dumbbellKg,
  weights,
  playing,
  speed,
}: {
  move: DemoMove;
  gender: DemoGender;
  focus: MuscleFocus | null;
  fault: Fault | null;
  barPlates: readonly number[] | null;
  dumbbellKg: number | null;
  weights: boolean;
  playing: boolean;
  speed: number;
}) {
  const build = BUILDS[gender];
  const id = useSvgId();
  // Unloaded, some moves use natural arms instead of a grip on nothing.
  const move = useMemo(() => (weights ? loadedMove : withoutWeights(loadedMove)), [weights, loadedMove]);
  const barbell = weights && (move.hold === 'barbell' || move.hold === 'backBar');
  const bare = !weights;
  const plates = useMemo(
    () => (barbell ? (barPlates ?? platesFor(60)) : dumbbellKg ? [dumbbellKg] : []),
    [barbell, barPlates, dumbbellKg],
  );
  const load = barbell ? BAR_KG + 2 * plates.reduce((a, b) => a + b, 0) : 0;
  const stage = useMemo(() => {
    // Frame for the biggest plates so the view doesn't jump as plates go on.
    const box = moveBounds(move, build, fault, barbell ? [25] : null);
    const a = drawFigure(move, build, STILL_PHASE, { fault, focus, plates, bare });
    const b = drawFigure(move, build, 0.7, { fault, focus, plates, bare });
    const layers = LAYERS.filter((k) => a.d[k] !== '' || b.d[k] !== '' || k === 'shadow');
    return { box, layers, trail: fault ? '' : motionTrail(move, build) };
  }, [move, build, fault, focus, plates, barbell, bare]);

  // Heavier bars move a little slower, like real lifting.
  const slow = barbell ? 1 + Math.min(0.5, load / 250) : 1;
  const phase = usePhase((move.duration * slow) / (fault?.speed ?? 1) / speed, playing);
  const frame = useDerivedValue(() => drawFigure(move, build, phase.get(), { fault, focus, plates, bare }));
  const ghost = useDerivedValue(() => (fault ? drawGhost(move, build, phase.get()) : EMPTY));
  const paints = paintFor(gender, id);
  const box = stage.box;

  return (
    <View style={styles.fill}>
      <Svg width="100%" height="100%" viewBox={`${box.x0} ${-box.y1} ${box.x1 - box.x0} ${box.y1 - box.y0}`} preserveAspectRatio="xMidYMax meet">
        <Backdrop box={box} gender={gender} id={id} />
        {stage.trail ? (
          <Path d={stage.trail} stroke={STUDIO.trail} strokeWidth={1.4} strokeDasharray="3 4" strokeOpacity={0.6} fill="none" />
        ) : null}
        {fault ? <GhostLayer d={ghost} /> : null}
        {/* Plates sit behind the lifter (as the bar's far side would) so they never hide the body. */}
        {barbell
          ? Array.from({ length: MAX_PLATES }, (_, i) => (
              <PlateLayer key={i} index={i} frame={frame} color={plateColor(plates[i] ?? 0)} />
            ))
          : null}
        {stage.layers.map((k) => (
          <Layer key={k} name={k} paint={paints[k]} frame={frame} phase={phase} />
        ))}
        {barbell ? <PlateLayer index={MAX_PLATES} frame={frame} color="#C9CED6" /> : null}
      </Svg>
      {fault?.front === 'knees' ? <FrontInset frame={frame} /> : null}
    </View>
  );
}

function Layer({ name, paint, frame, phase }: { name: LayerKey; paint: Paint; frame: SharedValue<FigureFrame>; phase: SharedValue<number> }) {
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

function PlateLayer({ index, frame, color }: { index: number; frame: SharedValue<FigureFrame>; color: string }) {
  const animatedProps = useAnimatedProps(() => ({ d: frame.get().plates[index] || EMPTY }));
  return <AnimatedPath animatedProps={animatedProps} fill={color} stroke="#0B0D10" strokeWidth={0.7} />;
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
        <AnimatedPath animatedProps={badProps} fill={STUDIO.front} />
        <AnimatedPath animatedProps={flagProps} fill={STUDIO.flag} fillOpacity={0.2} stroke={STUDIO.flag} strokeWidth={2} />
      </Svg>
    </View>
  );
}

/** Moves that happen side to side, seen face-on. */
function FrontDemo({
  move,
  gender,
  fault,
  playing,
  speed,
}: {
  move: FrontMove;
  gender: DemoGender;
  fault: FrontFault | null;
  playing: boolean;
  speed: number;
}) {
  const build: Build = BUILDS[gender];
  const id = useSvgId();
  const box = useMemo(() => frontBounds(move, build), [move, build]);
  const phase = usePhase(move.duration / (fault?.speed ?? 1) / speed, playing);
  const frame = useDerivedValue(() => drawFrontFigure(move, build, phase.get(), fault));
  const ghost = useDerivedValue(() => (fault ? drawFrontFigure(move, build, phase.get(), null).outline : EMPTY));
  const parts: { key: keyof FrontPaths; fill: string }[] = [
    { key: 'hair', fill: OUTFITS[gender].hair },
    { key: 'skin', fill: g(id, 'skin') },
    { key: 'bottom', fill: g(id, 'bottom') },
    { key: 'top', fill: g(id, 'top') },
    { key: 'shoes', fill: g(id, 'shoe') },
    { key: 'props', fill: STUDIO.propNear },
  ];
  return (
    <View style={styles.fill}>
      <Svg width="100%" height="100%" viewBox={`${box.x0} ${-box.y1} ${box.x1 - box.x0} ${box.y1 - box.y0}`} preserveAspectRatio="xMidYMax meet">
        <Backdrop box={box} gender={gender} id={id} />
        {fault ? <GhostLayer d={ghost} /> : null}
        {parts.map((p) => (
          <FrontLayer key={p.key} frame={frame} part={p.key} fill={p.fill} />
        ))}
        {fault ? <FrontLayer frame={frame} part="flag" fill={STUDIO.flag} flag /> : null}
      </Svg>
    </View>
  );
}

function FrontLayer({ frame, part, fill, flag = false }: { frame: SharedValue<FrontPaths>; part: keyof FrontPaths; fill: string; flag?: boolean }) {
  const animatedProps = useAnimatedProps(() => {
    const v = frame.get()[part];
    return { d: typeof v === 'string' && v ? v : EMPTY };
  });
  return (
    <AnimatedPath
      animatedProps={animatedProps}
      fill={fill}
      fillOpacity={flag ? 0.2 : 1}
      stroke={flag ? STUDIO.flag : undefined}
      strokeWidth={flag ? 2.2 : undefined}
    />
  );
}

const LAYER_FILL_3D: Record<Layer3D, (id: string, gender: DemoGender) => string> = {
  shadow: (id) => g(id, 'shadow'),
  bar: () => '#C9CED6',
  backSkin: (id) => g(id, 'skinFar'),
  backCover: (id) => g(id, 'bottomFar'),
  backShoe: (id) => g(id, 'shoeFar'),
  hips: (id) => g(id, 'bottom'),
  torso: (id) => g(id, 'top'),
  neck: (id) => g(id, 'skin'),
  head: (id) => g(id, 'skin'),
  hair: (_id, gender) => OUTFITS[gender].hair,
  face: (_id, gender) => OUTFITS[gender].features,
  frontSkin: (id) => g(id, 'skin'),
  frontCover: (id) => g(id, 'bottom'),
  frontShoe: (id) => g(id, 'shoe'),
};

/** The coach on a turntable: drag (or use the presets) to walk around the movement. */
function TurntableDemo({
  move: loadedMove,
  gender,
  fault,
  barPlates,
  weights,
  playing,
  speed,
  yaw,
}: {
  move: DemoMove;
  gender: DemoGender;
  fault: Fault | null;
  barPlates: readonly number[] | null;
  weights: boolean;
  playing: boolean;
  speed: number;
  yaw: SharedValue<number>;
}) {
  const build = BUILDS[gender];
  const id = useSvgId();
  const move = useMemo(() => (weights ? loadedMove : withoutWeights(loadedMove)), [weights, loadedMove]);
  const barbell = weights && (move.hold === 'barbell' || move.hold === 'backBar');
  const plates = useMemo(() => (barbell ? (barPlates ?? platesFor(60)) : []), [barbell, barPlates]);
  const box = useMemo(() => bounds3D(move, build, barbell), [move, build, barbell]);
  const phase = usePhase(move.duration / (fault?.speed ?? 1) / speed, playing);
  const frame = useDerivedValue(() => drawFigure3D(move, build, phase.get(), yaw.get(), { fault, plates, weights }));
  return (
    <View style={styles.fill}>
      <Svg width="100%" height="100%" viewBox={`${box.x0} ${-box.y1} ${box.x1 - box.x0} ${box.y1 - box.y0}`} preserveAspectRatio="xMidYMax meet">
        <Backdrop box={box} gender={gender} id={id} />
        {barbell ? Array.from({ length: MAX_PLATES * 2 }, (_, i) => <Plate3D key={`b${i}`} frame={frame} index={i} front={false} color={plateColor(plates[i % MAX_PLATES] ?? 0)} />) : null}
        {LAYERS_3D.map((k) => (
          <Layer3DPath key={k} frame={frame} name={k} fill={LAYER_FILL_3D[k](id, gender)} />
        ))}
        {barbell ? Array.from({ length: MAX_PLATES * 2 }, (_, i) => <Plate3D key={`f${i}`} frame={frame} index={i} front color={plateColor(plates[i % MAX_PLATES] ?? 0)} />) : null}
      </Svg>
    </View>
  );
}

function Layer3DPath({ frame, name, fill }: { frame: SharedValue<Frame3D>; name: Layer3D; fill: string }) {
  const animatedProps = useAnimatedProps(() => ({ d: frame.get().d[name] || EMPTY }));
  return <AnimatedPath animatedProps={animatedProps} fill={fill} fillOpacity={name === 'shadow' ? 0.5 : 1} />;
}

function Plate3D({ frame, index, front, color }: { frame: SharedValue<Frame3D>; index: number; front: boolean; color: string }) {
  const animatedProps = useAnimatedProps(() => {
    const f = frame.get();
    return { d: (front ? f.frontPlates : f.backPlates)[index] || EMPTY };
  });
  return <AnimatedPath animatedProps={animatedProps} fill={color} stroke="#0B0D10" strokeWidth={0.7} />;
}

/** One frame, no animation: cheap enough for every row of a list. */
export const DemoStill = memo(function DemoStill({ demo, gender }: { demo: Demo; gender: DemoGender }) {
  const build = BUILDS[gender];
  const id = useSvgId();
  const still = useMemo(() => {
    if (demo.kind === 'front') {
      const box = frontBounds(demo.move, build);
      const f = drawFrontFigure(demo.move, build, STILL_PHASE);
      return {
        box,
        paths: [
          { d: f.hair, fill: OUTFITS[gender].hair },
          { d: f.skin, fill: g(id, 'skin') },
          { d: f.bottom, fill: g(id, 'bottom') },
          { d: f.top, fill: g(id, 'top') },
          { d: f.shoes, fill: g(id, 'shoe') },
          { d: f.props, fill: STUDIO.propNear },
        ],
      };
    }
    const move = demo.move;
    const plates = move.hold === 'barbell' || move.hold === 'backBar' ? platesFor(60) : [];
    const box = moveBounds(move, build, null, plates);
    const f = drawFigure(move, build, STILL_PHASE, { plates });
    const paints = paintFor(gender, id);
    return {
      box,
      paths: [
        ...f.plates.slice(0, MAX_PLATES).map((d, i) => ({ d, fill: plateColor(plates[i] ?? 0) })),
        ...LAYERS.filter((k) => f.d[k] && !paints[k].glow && k !== 'shine' && k !== 'flag').map((k) => ({ d: f.d[k], fill: paints[k].fill })),
        { d: f.plates[MAX_PLATES] ?? '', fill: '#C9CED6' },
      ],
    };
  }, [demo, build, gender, id]);
  const box = still.box;
  return (
    <Svg width="100%" height="100%" viewBox={`${box.x0} ${-box.y1} ${box.x1 - box.x0} ${box.y1 - box.y0}`} preserveAspectRatio="xMidYMax meet">
      <Backdrop box={box} gender={gender} id={id} />
      {still.paths.map((p, i) => (p.d ? <Path key={i} d={p.d} fill={p.fill} /> : null))}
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
