import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PanResponder, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "../../components/AppText";
import { PressableScale } from "../../components/PressableScale";
import { DEMO_GENDERS, STUDIO } from "../../demo/characters";
import { ExerciseDemo } from "../../demo/ExerciseDemo";
import { demoFor } from "../../demo/moves";
import type { MuscleGroup, Pattern } from "../../lib/schemas/content";
import { colors, radius, space, touch } from "../../theme/tokens";
import { figureFocus } from "../muscles/mapping";
import { useDemoGender } from "../settings/hooks";
import { ExerciseVideo } from "./ExerciseVideo";
import { PATTERN_ICON } from "./patternIcon";

type Props = {
  slug: string;
  name: string;
  pattern: Pattern;
  muscles: readonly MuscleGroup[];
  /** A licensed clip, when one exists for this exercise. */
  videoUrl?: string | null;
  height?: number;
  /** Show the female / male coach switch and the glow legend under the stage. */
  showControls?: boolean;
  /** Act out common mistake number `mistake` (good form shows as a green ghost). */
  mistake?: number | null;
  /** Barbell plates per side, heaviest first. */
  plates?: readonly number[] | null;
  /** Dumbbell weight per hand, kg. */
  dumbbellKg?: number | null;
  /** Draw the weights; off shows the movement on its own (the default). */
  weights?: boolean;
};

/**
 * How an exercise is shown: a real clip when we have one, otherwise the
 * animated studio coach (vectors, so it works offline and costs no data),
 * otherwise a placeholder.
 */
export function ExerciseMedia({
  slug,
  name,
  pattern,
  muscles,
  videoUrl,
  height = 240,
  showControls = false,
  mistake = null,
  plates = null,
  dumbbellKg = null,
  weights = false,
}: Props) {
  const { t } = useTranslation();
  const coach = useDemoGender();
  const demo = demoFor(slug);
  const focus = useMemo(() => figureFocus(muscles), [muscles]);
  const fault = mistake !== null;
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const [turntable, setTurntable] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const yaw = useSharedValue(0);
  const dragStart = useSharedValue(0);
  const canTurn = demo?.kind === "side" && !fault;

  // Drag across the stage to walk around the coach.
  const drag = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 4,
        onPanResponderGrant: () => {
          cancelAnimation(yaw);
          setSpinning(false);
          dragStart.set(yaw.get());
        },
        onPanResponderMove: (_e, g) => yaw.set(dragStart.get() + g.dx * 0.6),
      }),
    [yaw, dragStart],
  );

  const turnTo = (deg: number) => {
    setSpinning(false);
    cancelAnimation(yaw);
    const now = yaw.get();
    // Take the short way round.
    const target = now + ((((deg - now) % 360) + 540) % 360) - 180;
    yaw.set(
      withTiming(target, { duration: 600, easing: Easing.inOut(Easing.cubic) }),
    );
  };
  const toggleSpin = () => {
    if (spinning) {
      cancelAnimation(yaw);
      setSpinning(false);
      return;
    }
    setSpinning(true);
    const now = yaw.get();
    yaw.set(
      withRepeat(
        withTiming(now + 360, { duration: 9000, easing: Easing.linear }),
        -1,
        false,
      ),
    );
  };

  if (videoUrl && !fault) {
    return <ExerciseVideo url={videoUrl} name={name} height={height} />;
  }
  if (!demo) return <Placeholder pattern={pattern} height={height} />;

  return (
    <View style={styles.wrap}>
      <View
        style={[styles.stage, { height }, fault && styles.stageFault]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t("demo.label", { name })}
      >
        <ExerciseDemo
          demo={demo}
          gender={coach.gender}
          focus={focus}
          mistake={mistake}
          plates={plates}
          dumbbellKg={dumbbellKg}
          weights={weights}
          playing={playing}
          speed={slow ? 0.5 : 1}
          yaw={turntable && canTurn ? yaw : null}
        />
        {turntable && canTurn ? (
          <View style={StyleSheet.absoluteFill} {...drag.panHandlers} />
        ) : null}
        <View style={styles.stageBar}>
          <StageButton
            icon={playing ? "pause" : "play"}
            label={playing ? t("demo.pause") : t("demo.play")}
            onPress={() => setPlaying((p) => !p)}
          />
          <StageButton
            text={slow ? "0.5×" : "1×"}
            label={slow ? t("demo.normalSpeed") : t("demo.slowMotion")}
            onPress={() => setSlow((v) => !v)}
            active={slow}
          />
          {canTurn ? (
            <StageButton
              text="360°"
              label={turntable ? t("demo.view360Off") : t("demo.view360")}
              onPress={() => {
                setTurntable((v) => !v);
                turnTo(turntable ? 0 : 35);
              }}
              active={turntable}
            />
          ) : null}
        </View>
        {turntable && canTurn ? (
          <View style={styles.viewBar}>
            {(
              [
                ["side", 0],
                ["front", 90],
                ["back", 270],
              ] as const
            ).map(([key, deg]) => (
              <StageButton
                key={key}
                text={t(`demo.views.${key}`)}
                label={t(`demo.views.${key}`)}
                onPress={() => turnTo(deg)}
              />
            ))}
            <StageButton
              text="⟳"
              label={spinning ? t("demo.stopSpin") : t("demo.spin")}
              onPress={toggleSpin}
              active={spinning}
            />
          </View>
        ) : null}
        {fault ? null : (
          <View
            style={styles.legendOverlay}
            importantForAccessibility="no-hide-descendants"
          >
            <View
              style={[styles.dot, { backgroundColor: STUDIO.muscleMain }]}
            />
            <AppText variant="caption" tone="muted">
              {t("muscles.level3")}
            </AppText>
            <View
              style={[styles.dot, { backgroundColor: STUDIO.muscleSupport }]}
            />
            <AppText variant="caption" tone="muted">
              {t("muscles.level2")}
            </AppText>
          </View>
        )}
      </View>
      {showControls ? (
        <View style={styles.controls}>
          <View
            style={styles.switch}
            accessibilityRole="radiogroup"
            accessibilityLabel={t("demo.coach")}
          >
            {DEMO_GENDERS.map((g) => {
              const selected = coach.gender === g;
              return (
                <PressableScale
                  key={g}
                  accessibilityRole="radio"
                  accessibilityLabel={t(`demo.${g}`)}
                  aria-checked={selected}
                  haptic="select"
                  onPress={() => coach.set(g)}
                  style={[styles.option, selected && styles.optionOn]}
                >
                  <Ionicons
                    name={g === "female" ? "woman" : "man"}
                    size={16}
                    color={selected ? colors.onAccent : colors.text}
                  />
                  <AppText
                    variant="caption"
                    tone={selected ? "onAccent" : "default"}
                  >
                    {t(`demo.${g}`)}
                  </AppText>
                </PressableScale>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function StageButton({
  icon,
  text,
  label,
  onPress,
  active = false,
}: {
  icon?: "play" | "pause";
  text?: string;
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.stageButton, active && styles.stageButtonOn]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={18}
          color={active ? colors.onAccent : colors.text}
        />
      ) : null}
      {text ? (
        <AppText variant="label" tone={active ? "onAccent" : "default"}>
          {text}
        </AppText>
      ) : null}
    </PressableScale>
  );
}

/** No animation for this move yet: a gentle pulse on its pattern icon (still with reduced motion). */
function Placeholder({
  pattern,
  height,
}: {
  pattern: Pattern;
  height: number;
}) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!reduced)
      pulse.set(withRepeat(withTiming(1.12, { duration: 900 }), -1, true));
  }, [pulse, reduced]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.get() }],
  }));

  return (
    <View
      style={[styles.placeholder, { height }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t("exercise.mediaPlaceholder")}
    >
      <Animated.View style={style}>
        <Ionicons
          name={PATTERN_ICON[pattern]}
          size={72}
          color={colors.accent}
        />
      </Animated.View>
      <AppText variant="caption" tone="muted">
        {t("exercise.mediaPlaceholder")}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  stage: {
    borderRadius: radius.lg,
    backgroundColor: STUDIO.stageEdge,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  stageFault: { borderColor: STUDIO.flag },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: space.sm,
  },
  switch: {
    flexDirection: "row",
    gap: space.xs,
    padding: space.xxs,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    minHeight: touch.minTarget,
    minWidth: touch.minTarget,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    justifyContent: "center",
  },
  optionOn: { backgroundColor: colors.accent },
  viewBar: {
    position: "absolute",
    bottom: space.sm,
    right: space.sm,
    flexDirection: "row",
    gap: space.xs,
  },
  stageBar: {
    position: "absolute",
    top: space.sm,
    right: space.sm,
    flexDirection: "row",
    gap: space.xs,
  },
  stageButton: {
    minWidth: touch.minTarget,
    height: touch.minTarget,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    backgroundColor: "rgba(11,13,16,0.72)",
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stageButtonOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  legendOverlay: {
    position: "absolute",
    left: space.sm,
    bottom: space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: space.xxs,
    borderRadius: radius.pill,
    backgroundColor: "rgba(11,13,16,0.72)",
  },
  legend: { flexDirection: "row", alignItems: "center", gap: space.xs },
  dot: { width: 10, height: 10, borderRadius: 5, marginLeft: space.xs },
  placeholder: {
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
});
