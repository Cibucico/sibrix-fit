import type { Equipment, Level, Programme } from '../../lib/schemas/content';
import {
  CONSENT_VERSION,
  type Goal,
  HEALTH_SCREEN_VERSION,
  type InjuryArea,
  PARQ_QUESTIONS,
  type ParqAnswers,
  type Profile,
} from '../../lib/schemas/user';
import type { Language } from '../../i18n/languages';
import type { RecordWrite } from '../../db/records';

/** What the user can pick in onboarding (body weight is always included). */
export const EQUIPMENT_CHOICES = [
  'chair_or_box',
  'bench',
  'dumbbell',
  'barbell',
  'sturdy_table_or_bar',
] as const;
export type EquipmentChoice = (typeof EQUIPMENT_CHOICES)[number];

/**
 * Maps the simple onboarding choices to every seed equipment tag they satisfy,
 * so exercises needing e.g. "bench_or_chair" match someone with a chair.
 */
export function expandEquipment(choices: readonly EquipmentChoice[]): Equipment[] {
  const out = new Set<Equipment>(['none', 'wall']);
  for (const c of choices) {
    switch (c) {
      case 'chair_or_box':
        out.add('chair_or_box').add('bench_or_chair').add('box_or_step');
        break;
      case 'bench':
        out.add('bench').add('bench_or_chair').add('bench_or_table').add('box_or_step');
        break;
      case 'dumbbell':
        out.add('dumbbell');
        break;
      case 'barbell':
        out.add('barbell').add('rack').add('squat_rack');
        break;
      case 'sturdy_table_or_bar':
        out.add('sturdy_table_or_bar').add('bench_or_table');
        break;
    }
  }
  return [...out];
}

export type ProgrammeAnswers = {
  level: Level;
  equipment: readonly Equipment[];
  session_minutes: number;
};

/**
 * Picks the starter programme. Short sessions win first (busy people), then
 * experienced lifters with a barbell, then anyone with dumbbells, else home.
 */
export function recommendProgrammeSlug(a: ProgrammeAnswers): string {
  if (a.session_minutes <= 20) return 'busy-parent-20';
  if (a.level !== 'beginner' && a.equipment.includes('barbell')) return 'intermediate-strength';
  if (a.equipment.includes('dumbbell')) return 'beginner-gym';
  return 'beginner-home';
}

export function recommendProgramme(
  a: ProgrammeAnswers,
  programmes: readonly Programme[],
): Programme | null {
  const slug = recommendProgrammeSlug(a);
  return (
    programmes.find((p) => p.slug === slug) ??
    programmes.find((p) => p.slug === 'beginner-home') ??
    programmes[0] ??
    null
  );
}

export function parqComplete(answers: Partial<ParqAnswers>): answers is ParqAnswers {
  return PARQ_QUESTIONS.every((q) => typeof answers[q] === 'boolean');
}

export function parqFlagged(answers: Partial<ParqAnswers>): boolean {
  return PARQ_QUESTIONS.some((q) => answers[q] === true);
}

export type OnboardingAnswers = {
  language: Language;
  goal: Goal;
  level: Level;
  equipment: EquipmentChoice[];
  days_per_week: number;
  session_minutes: number;
  injuries: InjuryArea[];
  injury_notes: string;
  /** Required when consent is given; ignored (never stored) without it. */
  parq: ParqAnswers | null;
};

/**
 * Everything onboarding saves, as one atomic batch. With consent: the three
 * consents first (the server checks POPIA consent before accepting health
 * data), then profile, health screen and programme enrolment. Without
 * consent: only the disclaimer and a profile with no health data at all.
 */
export function planOnboardingWrites(opts: {
  answers: OnboardingAnswers;
  consented: boolean;
  programme: Programme | null;
  now: Date;
  newId: () => string;
}): RecordWrite[] {
  const { answers, consented, programme, now, newId } = opts;
  if (consented && !answers.parq) throw new Error('Health screen answers are required with consent');
  const at = now.toISOString();
  const writes: RecordWrite[] = [];

  const consent = (kind: 'popia' | 'disclaimer' | 'health_screen') =>
    writes.push({
      table: 'consents',
      id: newId(),
      data: { kind, version: kind === 'health_screen' ? HEALTH_SCREEN_VERSION : CONSENT_VERSION, accepted_at: at },
    });

  if (consented) consent('popia');
  consent('disclaimer');
  if (consented) consent('health_screen');

  const notes = answers.injury_notes.trim();
  const profile: Profile = {
    display_name: null,
    goal: answers.goal,
    level: answers.level,
    equipment: expandEquipment(answers.equipment),
    days_per_week: answers.days_per_week,
    session_minutes: answers.session_minutes,
    injuries: consented ? answers.injuries : [],
    injury_notes: consented && notes ? notes : null,
    language: answers.language,
    data_mode: 'standard',
    onboarded_at: at,
  };
  writes.push({ table: 'profiles', id: 'me', data: profile });

  if (consented && answers.parq) {
    writes.push({
      table: 'health_screens',
      id: newId(),
      data: { version: HEALTH_SCREEN_VERSION, answers: answers.parq, flagged: parqFlagged(answers.parq) },
    });
    if (programme) {
      writes.push({
        table: 'user_programmes',
        id: newId(),
        data: {
          programme_id: programme.id,
          started_on: localDate(now),
          current_week: 1,
          next_day_index: 1,
          status: 'active',
        },
      });
    }
  }
  return writes;
}

/** YYYY-MM-DD in the device's time zone (training days follow the user's calendar). */
export function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
