import { PARQ_QUESTIONS } from '../../../lib/schemas/user';
import { canContinue } from '../steps';
import type { OnboardingDraft } from '../store';

const empty: OnboardingDraft = {
  language: null,
  goal: null,
  level: null,
  equipment: [],
  days_per_week: null,
  session_minutes: null,
  injuries: [],
  injury_notes: '',
  parq: {},
  parqAcknowledged: false,
  disclaimerAccepted: false,
  consentChecked: false,
};
const allNo = Object.fromEntries(PARQ_QUESTIONS.map((q) => [q, false]));

describe('onboarding gates', () => {
  it('requires an answer for single-choice questions', () => {
    expect(canContinue('goal', empty)).toBe(false);
    expect(canContinue('goal', { ...empty, goal: 'get_fit' })).toBe(true);
  });

  it('equipment and injuries are optional', () => {
    expect(canContinue('equipment', empty)).toBe(true);
    expect(canContinue('injuries', empty)).toBe(true);
  });

  it('health check blocks until every question is answered', () => {
    expect(canContinue('health', { ...empty, parq: { heart_or_bp: false } })).toBe(false);
    expect(canContinue('health', { ...empty, parq: allNo })).toBe(true);
  });

  it('a yes answer needs the see-a-doctor acknowledgement', () => {
    const flagged = { ...empty, parq: { ...allNo, chest_pain: true } };
    expect(canContinue('health', flagged)).toBe(false);
    expect(canContinue('health', { ...flagged, parqAcknowledged: true })).toBe(true);
  });

  it('disclaimer and consent must be ticked explicitly', () => {
    expect(canContinue('disclaimer', empty)).toBe(false);
    expect(canContinue('disclaimer', { ...empty, disclaimerAccepted: true })).toBe(true);
    expect(canContinue('consent', empty)).toBe(false);
    expect(canContinue('consent', { ...empty, consentChecked: true })).toBe(true);
  });
});
