// Tests the coach Edge Function's pure safety module (it has no Deno imports).
import {
  detectRedFlag,
  renderContext,
  SAFE_REPLIES,
  SYSTEM_PROMPT,
} from '../../../../supabase/functions/coach/safety';

describe('coach red flags (never sent to the model)', () => {
  it.each([
    'I get chest pain when I do burpees',
    'I felt dizzy after squats',
    "I can't breathe properly during cardio",
    'my fingers go numb on push-ups',
    "I'm pregnant, can I still train?",
  ])('urgent: %s', (m) => expect(detectRedFlag(m)).toBe('urgent'));

  it.each([
    'my knee hurts when I lunge',
    'I think I injured my shoulder',
    'sharp pain in my lower back',
    'swollen ankle after running',
  ])('pain: %s', (m) => expect(detectRedFlag(m)).toBe('pain'));

  it.each([
    'how many calories should I eat to lose weight?',
    'what calorie target should I set',
    'how do I lose 10 kg in 2 weeks',
    'is fasting for days ok',
  ])('nutrition: %s', (m) => expect(detectRedFlag(m)).toBe('nutrition'));

  it.each([
    'how deep should I squat?',
    'why did my goblet squat weight go up?',
    'what can I do instead of burpees?',
    'how long should I rest between sets',
    'I feel strong today!',
  ])('normal training questions go through: %s', (m) => expect(detectRedFlag(m)).toBeNull());

  it('every red flag has a referral reply', () => {
    expect(SAFE_REPLIES.urgent).toMatch(/10177|doctor/);
    expect(SAFE_REPLIES.pain).toMatch(/physiotherapist or doctor/);
    expect(SAFE_REPLIES.nutrition).toMatch(/dietitian/);
  });
});

describe('coach prompt', () => {
  it('system prompt carries the safety rules and is free of per-user data', () => {
    expect(SYSTEM_PROMPT).toMatch(/Never diagnose/);
    expect(SYSTEM_PROMPT).toMatch(/No calorie targets/);
    expect(SYSTEM_PROMPT).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('renders the user context compactly', () => {
    const text = renderContext({
      profile: { goal: 'build_strength', level: 'beginner', days_per_week: 3, session_minutes: 45, equipment: ['dumbbell'], injuries: ['knees'], language: 'zu' },
      healthFlagged: true,
      recentWorkouts: [{ date: '2026-10-03', exercises: ['Goblet Squat', 'Push-Up'], sets: 10 }],
      planChanges: [{ date: '2026-10-03', reason_key: 'loadUp', reason_params: { exercise: 'Goblet Squat', kg: 17.5 } }],
    });
    expect(text).toContain('Areas to be careful with: knees');
    expect(text).toContain('Health check flagged');
    expect(text).toContain('2026-10-03: 10 sets — Goblet Squat, Push-Up');
    expect(text).toContain('loadUp');
    expect(renderContext({ profile: null, healthFlagged: false, recentWorkouts: [], planChanges: [] })).toContain('No profile yet');
  });
});
