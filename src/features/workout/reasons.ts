import type { TFunction } from 'i18next';

import type { ReasonKey } from '../../engine';

const REASON_KEYS: readonly ReasonKey[] = [
  'loadUp', 'loadDown', 'hold', 'harderVariation', 'easierVariation', 'holdLonger', 'extraSet',
  'lowReadiness', 'lowImpactSwap', 'deloadScheduled', 'deloadPerformance', 'painSwap', 'manualSwap',
  'skillUnlocked',
];

export function isReasonKey(key: string): key is ReasonKey {
  return (REASON_KEYS as readonly string[]).includes(key);
}

/** The plain-language reason for a plan change, in the user's language. */
export function reasonText(t: TFunction, key: string, params: Record<string, string | number>): string | null {
  return isReasonKey(key) ? t(`engine.reason.${key}`, params) : null;
}
