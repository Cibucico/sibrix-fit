import { create } from 'zustand';

import type { Level } from '../../lib/schemas/content';
import type { Goal, InjuryArea, ParqAnswers } from '../../lib/schemas/user';
import type { Language } from '../../i18n/languages';
import type { EquipmentChoice } from './logic';

/**
 * In-memory onboarding draft. Deliberately NOT persisted: health answers must
 * not be stored anywhere until the user gives POPIA consent at the end.
 */
export type OnboardingDraft = {
  language: Language | null;
  goal: Goal | null;
  level: Level | null;
  equipment: EquipmentChoice[];
  days_per_week: number | null;
  session_minutes: number | null;
  injuries: InjuryArea[];
  injury_notes: string;
  parq: Partial<ParqAnswers>;
  parqAcknowledged: boolean;
  disclaimerAccepted: boolean;
  consentChecked: boolean;
};

const EMPTY: OnboardingDraft = {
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

type OnboardingStore = OnboardingDraft & {
  update: (patch: Partial<OnboardingDraft>) => void;
  reset: () => void;
};

export const useOnboarding = create<OnboardingStore>((set) => ({
  ...EMPTY,
  update: (patch) => set(patch),
  reset: () => set(EMPTY),
}));
