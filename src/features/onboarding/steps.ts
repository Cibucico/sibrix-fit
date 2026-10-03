import { parqComplete, parqFlagged } from './logic';
import type { OnboardingDraft } from './store';

export const STEPS = [
  'welcome',
  'language',
  'goal',
  'level',
  'equipment',
  'days',
  'minutes',
  'injuries',
  'health',
  'disclaimer',
  'consent',
  'done',
] as const;
export type Step = (typeof STEPS)[number];

/** Steps that show the progress bar (everything between welcome and done). */
export const QUESTION_STEPS: readonly Step[] = STEPS.filter((s) => s !== 'welcome' && s !== 'done');

/** Whether the user may move past `step` with the current draft. */
export function canContinue(step: Step, d: OnboardingDraft): boolean {
  switch (step) {
    case 'welcome':
    case 'equipment':
    case 'injuries':
    case 'done':
      return true;
    case 'language':
      return d.language !== null;
    case 'goal':
      return d.goal !== null;
    case 'level':
      return d.level !== null;
    case 'days':
      return d.days_per_week !== null;
    case 'minutes':
      return d.session_minutes !== null;
    case 'health':
      return parqComplete(d.parq) && (!parqFlagged(d.parq) || d.parqAcknowledged);
    case 'disclaimer':
      return d.disclaimerAccepted;
    case 'consent':
      return d.consentChecked;
  }
}
