/** @jest-environment node */
import fs from 'fs';
import path from 'path';

import {
  compareLocales,
  findHardcodedText,
  findUsedKeys,
  leafKeys,
  baseKey,
  type Messages,
} from './check';

const dir = path.join(__dirname, 'locales');
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Messages;
const en = read('en.json');
const srcRoot = path.join(__dirname, '..');

function walk(d: string): string[] {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(d, e.name);
    if (e.isDirectory()) return walk(full);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [full] : [];
  });
}

describe('locale files', () => {
  it.each(fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'en.json'))(
    '%s has every English key, no extras, and the same placeholders',
    (file) => {
      expect(compareLocales(en, read(file))).toEqual({ missing: [], extra: [], placeholders: [] });
    },
  );

  it('no translation is empty', () => {
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const flat = JSON.stringify(read(file));
      expect(flat).not.toMatch(/:\s*""/);
    }
  });
});

describe('the source uses the translation files properly', () => {
  const files = walk(srcRoot);
  const enKeys = new Set(leafKeys(en).map(baseKey));

  it('no user-visible text bypasses t()', () => {
    const problems = files
      .filter((f) => f.endsWith('.tsx') && !f.includes(`${path.sep}dev${path.sep}`))
      .flatMap((f) =>
        findHardcodedText(f, fs.readFileSync(f, 'utf8')).map(
          (x) => `${path.relative(srcRoot, f)}:${x.line} ${x.text}`,
        ),
      );
    expect(problems).toEqual([]);
  });

  it('every key used with t("...") exists in en.json', () => {
    const missing = files.flatMap((f) =>
      findUsedKeys(f, fs.readFileSync(f, 'utf8')).exact.flatMap((k) =>
        enKeys.has(k) || [...enKeys].some((e) => e.startsWith(`${k}.`))
          ? []
          : [`${path.relative(srcRoot, f)}: ${k}`],
      ),
    );
    expect(missing).toEqual([]);
  });
});

describe('the checker', () => {
  const find = (code: string) => findHardcodedText('x.tsx', code).map((f) => f.text);

  it('finds text, props, titles and conditional text', () => {
    expect(find('const A = () => <Text>Hello there</Text>;')).toEqual(['Hello there']);
    expect(find('const A = () => <Button label="Save changes" />;')).toEqual([
      'label="Save changes"',
    ]);
    expect(find('const A = () => <X title={`${n} score`} />;')).toEqual(['title=" score"']);
    expect(find("const A = () => <T>{ok ? 'Yes please' : t('x')}</T>;")).toEqual(['Yes please']);
    expect(find("const A = () => go({ title: 'Armor class' });")).toEqual(['title: "Armor class"']);
  });

  it('leaves translated text, symbols, dice and ignored lines alone', () => {
    expect(find("const A = () => <Text>{t('a.b')}</Text>;")).toEqual([]);
    expect(find('const A = () => <Text>●</Text>;')).toEqual([]);
    expect(find('const A = () => <Button label="d20" />;')).toEqual([]);
    expect(find('const A = () => <Button label="2d6" />;')).toEqual([]);
    expect(find('const A = () => (\n  // i18n-ignore\n  <Button label="Raw" />\n);')).toEqual([]);
    expect(find('const A = () => <View testID="plain-id" style={{}} />;')).toEqual([]);
  });

  it('finds used keys, including built ones', () => {
    const keys = findUsedKeys(
      'x.tsx',
      "const A = () => { t('a.b'); t(`c.${x}`); t(ok ? 'd.e' : 'd.f'); };",
    );
    expect(keys.exact.sort()).toEqual(['a.b', 'd.e', 'd.f']);
    expect(keys.prefixes).toEqual(['c.']);
  });

  it('compares locales: missing, extra, placeholders and plural forms', () => {
    const base = {
      a: 'Hi {{name}}',
      b: { c: 'x' },
      n_one: '{{count}} item',
      n_other: '{{count}} items',
    };
    expect(
      compareLocales(base, {
        a: 'Zdravo {{name}}',
        b: { c: 'y' },
        n_one: 'artikal',
        n_other: '{{count}} artikli',
      }),
    ).toEqual({ missing: [], extra: [], placeholders: [] });
    const diff = compareLocales(base, {
      a: 'Zdravo {{nam}}',
      b: {},
      z: 'extra',
      n_other: '{{count}} artikli',
    });
    expect(diff.placeholders).toEqual(['a']);
    expect(diff.missing).toEqual(['b.c']);
    expect(diff.extra).toEqual(['z']);
  });
});
