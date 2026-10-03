/**
 * Keeps zu/xh/af/st in step with en.json: adds missing keys as "" (shown in
 * English until translated), drops keys that no longer exist, keeps every
 * existing translation. Run: npm run i18n:sync
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

type Tree = { [key: string]: string | Tree };

const dir = join(__dirname, '..', 'src', 'i18n', 'locales');
const en = JSON.parse(readFileSync(join(dir, 'en.json'), 'utf8')) as Tree;

function mirror(source: Tree, existing: Tree | undefined): Tree {
  const out: Tree = {};
  for (const [key, value] of Object.entries(source)) {
    const prev = existing?.[key];
    out[key] =
      typeof value === 'string'
        ? typeof prev === 'string'
          ? prev
          : ''
        : mirror(value, typeof prev === 'object' ? prev : undefined);
  }
  return out;
}

for (const lang of ['zu', 'xh', 'af', 'st']) {
  const file = join(dir, `${lang}.json`);
  const existing = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Tree) : undefined;
  writeFileSync(file, `${JSON.stringify(mirror(en, existing), null, 2)}\n`);
  console.log(`synced ${lang}.json`);
}
