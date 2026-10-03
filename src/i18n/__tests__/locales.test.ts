import af from '../locales/af.json';
import en from '../locales/en.json';
import st from '../locales/st.json';
import xh from '../locales/xh.json';
import zu from '../locales/zu.json';

type Tree = { [key: string]: string | Tree };

function keys(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === 'string' ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`),
  );
}

describe('translations', () => {
  const enKeys = keys(en).sort();

  it.each([
    ['zu', zu],
    ['xh', xh],
    ['af', af],
    ['st', st],
  ] as const)('%s has exactly the same keys as en (run npm run i18n:sync)', (_lang, file) => {
    expect(keys(file as Tree).sort()).toEqual(enKeys);
  });

  it('has no empty English strings', () => {
    const empty = enKeys.filter((k) => {
      const value = k.split('.').reduce<Tree | string>((node, part) => (node as Tree)[part]!, en);
      return value === '';
    });
    expect(empty).toEqual([]);
  });
});
