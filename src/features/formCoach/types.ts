export type FormCoachCameraProps = {
  move: string;
  exerciseName: string;
  onDone: (result: { reps: number; seconds: number }) => void;
  /** The phone turned out too slow mid-session: fall back to manual logging. */
  onUnavailable: (reason: 'tooSlow') => void;
};
