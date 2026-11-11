/**
 * npm run i18n:check
 * - text shown to people that does not go through t()
 * - t('key') calls whose key is missing from en.json
 * - differences between en.json and the other locale files
 * Exits with 1 when anything is found. Put "// i18n-ignore" on (or just above) a line to allow it.
 */
import fs from 'fs';
import path from 'path';

import {
  baseKey,
  compareLocales,
  findHardcodedText,
  findUsedKeys,
  leafKeys,
  type Messages,
} from '../src/i18n/check';

const root = path.join(__dirname, '..');
const src = path.join(root, 'src');
const localeDir = path.join(src, 'i18n', 'locales');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return walk(full);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [full] : [];
  });
}

const problems: string[] = [];
const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8')) as Messages;
const en = read(path.join(localeDir, 'en.json'));
const enKeys = new Set(leafKeys(en).map(baseKey));

const used = new Set<string>();
const prefixes = new Set<string>();
for (const file of walk(src)) {
  const rel = path.relative(root, file);
  const text = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.tsx') && !rel.includes(`${path.sep}dev${path.sep}`)) {
    for (const f of findHardcodedText(file, text)) {
      problems.push(`${rel}:${f.line}  text not translated (${f.kind}): ${f.text}`);
    }
  }
  const keys = findUsedKeys(file, text);
  for (const k of keys.exact) {
    used.add(k);
    if (!enKeys.has(k) && ![...enKeys].some((e) => e.startsWith(`${k}.`))) {
      problems.push(`${rel}  key "${k}" is not in en.json`);
    }
  }
  for (const p of keys.prefixes) prefixes.add(p);
}

for (const name of fs.readdirSync(localeDir)) {
  if (name === 'en.json' || !name.endsWith('.json')) continue;
  const diff = compareLocales(en, read(path.join(localeDir, name)));
  for (const k of diff.missing) problems.push(`${name}  missing "${k}"`);
  for (const k of diff.extra) problems.push(`${name}  extra "${k}" (not in en.json)`);
  for (const k of diff.placeholders)
    problems.push(`${name}  "${k}" has different {{placeholders}} than en.json`);
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problem(s).`);
  process.exit(1);
}
console.log(
  `i18n ok: ${enKeys.size} keys, ${used.size} used directly, ${prefixes.size} built from a prefix.`,
);
