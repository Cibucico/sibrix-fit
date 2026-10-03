// Kept separate from ./index so schemas and tests can import it without
// pulling in i18next or native modules.
export const LANGUAGES = ['en', 'zu', 'xh', 'af', 'st'] as const;
export type Language = (typeof LANGUAGES)[number];

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}
