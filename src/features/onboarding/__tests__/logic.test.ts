import snapshot from '../../../db/content-snapshot.json';
import { ContentSnapshotSchema } from '../../../lib/schemas/content';
import { PARQ_QUESTIONS, type ParqAnswers } from '../../../lib/schemas/user';
import {
  expandEquipment,
  localDate,
  type OnboardingAnswers,
  parqComplete,
  parqFlagged,
  planOnboardingWrites,
  recommendProgramme,
  recommendProgrammeSlug,
} from '../logic';

const content = ContentSnapshotSchema.parse(snapshot);
const allNo = Object.fromEntries(PARQ_QUESTIONS.map((q) => [q, false])) as ParqAnswers;

const answers: OnboardingAnswers = {
  language: 'en',
  goal: 'get_fit',
  level: 'beginner',
  equipment: ['chair_or_box'],
  days_per_week: 3,
  session_minutes: 30,
  injuries: ['knees'],
  injury_notes: '  old ACL injury  ',
  parq: allNo,
};

let n = 0;
const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const now = new Date('2026-10-03T08:00:00.000Z');

describe('expandEquipment', () => {
  it('always includes body weight and a wall', () => {
    expect(expandEquipment([])).toEqual(['none', 'wall']);
  });
  it('a chair satisfies bench_or_chair and box_or_step moves', () => {
    expect(expandEquipment(['chair_or_box'])).toEqual(
      expect.arrayContaining(['chair_or_box', 'bench_or_chair', 'box_or_step']),
    );
  });
  it('a barbell implies racks', () => {
    expect(expandEquipment(['barbell'])).toEqual(expect.arrayContaining(['barbell', 'rack', 'squat_rack']));
  });
});

describe('recommendProgramme', () => {
  const base = { level: 'beginner' as const, equipment: expandEquipment([]), session_minutes: 30 };

  it.each([
    [{ ...base, session_minutes: 20 }, 'busy-parent-20'],
    [{ ...base, session_minutes: 15, equipment: expandEquipment(['barbell']) }, 'busy-parent-20'],
    [{ ...base, level: 'intermediate' as const, equipment: expandEquipment(['barbell', 'dumbbell']) }, 'intermediate-strength'],
    [{ ...base, equipment: expandEquipment(['barbell', 'dumbbell']) }, 'beginner-gym'],
    [{ ...base, equipment: expandEquipment(['dumbbell']) }, 'beginner-gym'],
    [{ ...base, level: 'intermediate' as const }, 'beginner-home'],
    [base, 'beginner-home'],
  ])('%o -> %s', (input, slug) => {
    expect(recommendProgrammeSlug(input)).toBe(slug);
  });

  it('every recommended slug exists in the seeded programmes', () => {
    for (const slug of ['busy-parent-20', 'intermediate-strength', 'beginner-gym', 'beginner-home']) {
      expect(content.programmes.some((p) => p.slug === slug)).toBe(true);
    }
    expect(recommendProgramme(base, content.programmes)?.slug).toBe('beginner-home');
  });
});

describe('PAR-Q', () => {
  it('is incomplete until every question is answered', () => {
    expect(parqComplete({ heart_or_bp: false })).toBe(false);
    expect(parqComplete(allNo)).toBe(true);
  });
  it('flags any yes answer', () => {
    expect(parqFlagged(allNo)).toBe(false);
    expect(parqFlagged({ ...allNo, dizziness: true })).toBe(true);
  });
});

describe('planOnboardingWrites', () => {
  const programme = recommendProgramme(
    { level: 'beginner', equipment: expandEquipment(['chair_or_box']), session_minutes: 30 },
    content.programmes,
  );

  it('with consent: consents first, then profile, health screen, enrolment', () => {
    const writes = planOnboardingWrites({ answers, consented: true, programme, now, newId });
    expect(writes.map((w) => w.table)).toEqual([
      'consents', 'consents', 'consents', 'profiles', 'health_screens', 'user_programmes',
    ]);
    expect(writes.filter((w) => w.table === 'consents').map((w) => (w.data as { kind: string }).kind)).toEqual([
      'popia', 'disclaimer', 'health_screen',
    ]);
    const profile = writes.find((w) => w.table === 'profiles');
    expect(profile?.id).toBe('me');
    expect(profile?.data).toMatchObject({
      injuries: ['knees'],
      injury_notes: 'old ACL injury',
      onboarded_at: now.toISOString(),
    });
    expect(writes.find((w) => w.table === 'user_programmes')?.data).toMatchObject({
      programme_id: programme?.id,
      current_week: 1,
      status: 'active',
      started_on: localDate(now),
    });
  });

  it('without consent: no health data is written at all', () => {
    const writes = planOnboardingWrites({ answers, consented: false, programme, now, newId });
    expect(writes.map((w) => w.table)).toEqual(['consents', 'profiles']);
    expect(writes[0]?.data).toMatchObject({ kind: 'disclaimer' });
    expect(writes[1]?.data).toMatchObject({ injuries: [], injury_notes: null });
  });

  it('records the PAR-Q flag', () => {
    const writes = planOnboardingWrites({
      answers: { ...answers, parq: { ...allNo, chest_pain: true } },
      consented: true,
      programme,
      now,
      newId,
    });
    expect(writes.find((w) => w.table === 'health_screens')?.data).toMatchObject({ flagged: true });
  });
});
