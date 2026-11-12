import { useQuery } from '@tanstack/react-query';

/** Camera angles filmed per exercise (same list as the gym shot list, scripts/shot-list.ts). */
export type Angle = 'side' | '45' | 'front';

const SIDE: Angle[] = ['side'];
const SIDE_45: Angle[] = ['side', '45'];
const SIDE_FRONT: Angle[] = ['side', 'front'];
const ALL: Angle[] = ['side', '45', 'front'];

const ANGLES: Record<string, Angle[]> = {
  'bodyweight-squat': ALL, 'goblet-squat': ALL, 'back-squat': ALL, 'reverse-lunge': ALL, deadlift: ALL,
  'box-squat': SIDE_45, 'split-squat': SIDE_45, 'bulgarian-split-squat': SIDE_45, 'dumbbell-step-up': SIDE_45,
  'push-up': SIDE_45, 'chair-dip': SIDE_45, 'dumbbell-romanian-deadlift': SIDE_45, 'barbell-row': SIDE_45,
  'dumbbell-row': SIDE_45, 'bench-press': SIDE_45, 'dumbbell-bench-press': SIDE_45,
  'dumbbell-overhead-triceps-extension': SIDE_45, 'dead-bug': SIDE_45, burpee: SIDE_45,
  'overhead-press': SIDE_FRONT, 'dumbbell-shoulder-press': SIDE_FRONT, 'dumbbell-biceps-curl': SIDE_FRONT,
  'dumbbell-farmers-carry': SIDE_FRONT,
  'dumbbell-lateral-raise': ['front', '45'], 'side-plank': ['front'], 'jumping-jack': ['front'],
};

export function anglesFor(slug: string): Angle[] {
  return ANGLES[slug] ?? SIDE;
}

const BASE = process.env.EXPO_PUBLIC_SUPABASE_URL;

/**
 * Public URL of a filmed clip in the `exercise-videos` bucket. Upload files
 * named exactly as the shot list says (e.g. `deadlift-45.mp4`) and they appear.
 */
export function videoUrl(slug: string, angle: Angle): string | null {
  return BASE ? `${BASE}/storage/v1/object/public/exercise-videos/${slug}-${angle}.mp4` : null;
}

/** Which angles of an exercise have been uploaded (a cheap HEAD request each). */
export function useFilmedAngles(slug: string) {
  return useQuery({
    queryKey: ['filmed', slug],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const found = await Promise.all(
        anglesFor(slug).map(async (angle) => {
          const url = videoUrl(slug, angle);
          if (!url) return null;
          try {
            const res = await fetch(url, { method: 'HEAD' });
            return res.ok ? { angle, url } : null;
          } catch {
            return null;
          }
        }),
      );
      return found.filter((f): f is { angle: Angle; url: string } => f !== null);
    },
  });
}
