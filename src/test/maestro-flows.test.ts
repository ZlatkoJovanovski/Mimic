/** @jest-environment node */
/**
 * The Maestro flows cannot run here (they need a device and the maestro tool), so this checks what
 * can be checked without one: the files are well formed, every id exists in the app, every text a
 * flow taps or expects is text that the app really has, and subflows get the inputs they use.
 */
import fs from 'fs';
import { load as loadYaml, loadAll as loadAllYaml } from 'js-yaml';
import path from 'path';

import { classes, monsters, races, spells } from '@/db/srd/schema';
import { SHEET_TABS } from '@/features/sheet/tabs';
import { createTestSrdDb } from './srd-db';

const root = path.join(__dirname, '..', '..');
const dir = path.join(root, '.maestro');
const srdRoot = path.join(root, 'src');

type Command = string | Record<string, unknown>;
interface Flow {
  file: string;
  header: Record<string, unknown>;
  commands: Command[];
}

function load(file: string): Flow {
  const docs = loadAllYaml(fs.readFileSync(path.join(dir, file), 'utf8')) as unknown[];
  const header = (docs.length > 1 ? docs[0] : {}) as Record<string, unknown>;
  const commands = (docs.length > 1 ? docs[1] : docs[0]) as Command[];
  return { file, header, commands };
}

const topFlows = fs.readdirSync(dir).filter((f) => f.endsWith('.yaml') && f !== 'config.yaml');
const subflows = fs.readdirSync(path.join(dir, 'subflows')).map((f) => `subflows/${f}`);
const flows = [...topFlows, ...subflows].map(load);
const config = loadYaml(fs.readFileSync(path.join(dir, 'config.yaml'), 'utf8')) as {
  flows: string[];
  executionOrder: { flowsOrder: string[] };
};

// --- what the app contains --------------------------------------------------------------------

function walk(d: string): string[] {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(d, e.name);
    if (e.isDirectory()) return walk(full);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [full] : [];
  });
}

const source = walk(srdRoot)
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n');
const testIds = new Set([...source.matchAll(/testID="([^"]+)"/g)].map((m) => m[1]!));
// Ids built from a prefix: <prefix>-<option value>.
const sheetTabIds = SHEET_TABS.map((t) => `sheet-tab-${t}`);
sheetTabIds.forEach((i) => testIds.add(i));
const prefixed = [...source.matchAll(/testIDPrefix="([^"]+)"/g)].map((m) => m[1]!);

const en = JSON.parse(
  fs.readFileSync(path.join(srdRoot, 'i18n', 'locales', 'en.json'), 'utf8'),
) as Record<string, unknown>;
function leaves(o: Record<string, unknown>): string[] {
  return Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : leaves(v as never)));
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** "Added {{name}}." -> a regex that matches "Added 3 × Goblin." */
const patterns = leaves(en)
  .filter((v) => v.replace(/\{\{\s*\w+\s*\}\}/g, '').replace(/\s/g, '').length >= 3)
  .map(
    (v) =>
      new RegExp(
        `^${v
          .split(/\{\{\s*\w+\s*\}\}/)
          .map(escape)
          .join('.+?')}$`,
        'i',
      ),
  );
const enWords = new Set(leaves(en).flatMap((v) => v.toLowerCase().match(/[a-zà-ž]{3,}/g) ?? []));

const srd = createTestSrdDb();
afterAll(srd.close);
const contentNames = [
  ...srd.db
    .select({ n: spells.name })
    .from(spells)
    .all()
    .map((r) => r.n),
  ...srd.db
    .select({ n: monsters.name })
    .from(monsters)
    .all()
    .map((r) => r.n),
  ...srd.db
    .select({ n: classes.name })
    .from(classes)
    .all()
    .map((r) => r.n),
  ...srd.db
    .select({ n: races.name })
    .from(races)
    .all()
    .map((r) => r.n),
];
const spellText = srd.db
  .select({ d: spells.desc })
  .from(spells)
  .all()
  .map((r) => r.d.toLowerCase())
  .join('\n');
const contentLower = new Set(contentNames.map((n) => n.toLowerCase()));
const contentWords = new Set(
  contentNames.flatMap((n) => n.toLowerCase().match(/[a-zà-ž]{3,}/g) ?? []),
);

// --- helpers to read flows ---------------------------------------------------------------------

const asObject = (c: Command): [string, unknown] => {
  if (typeof c === 'string') return [c, null];
  const [k] = Object.keys(c);
  return [k!, c[k!]];
};

/** Strings typed by the flows (names of things the flow itself creates). */
const typed = new Set<string>();
const envValues = new Set<string>();
for (const f of flows) {
  for (const c of f.commands) {
    const [name, arg] = asObject(c);
    if (name === 'inputText' && typeof arg === 'string') typed.add(arg.toLowerCase());
    if (name === 'runFlow' && arg && typeof arg === 'object') {
      const env = (arg as { env?: Record<string, string> }).env ?? {};
      for (const v of Object.values(env)) envValues.add(String(v).toLowerCase());
    }
  }
}

interface Selector {
  text?: string;
  id?: string;
}

/** Every text or id a command refers to. */
function selectors(c: Command): Selector[] {
  const [name, arg] = asObject(c);
  const out: Selector[] = [];
  const take = (v: unknown) => {
    if (typeof v === 'string') out.push({ text: v });
    else if (v && typeof v === 'object') {
      const o = v as { text?: string; id?: string; element?: unknown };
      if (o.text) out.push({ text: o.text });
      if (o.id) out.push({ id: o.id });
      if (o.element) take(o.element);
    }
  };
  if (
    ['tapOn', 'longPressOn', 'assertVisible', 'assertNotVisible', 'scrollUntilVisible'].includes(
      name,
    )
  )
    take(arg);
  return out;
}

const stripEnv = (s: string) => s.replace(/\$\{[A-Z_]+\}/g, '');
const isRegex = (s: string) => /\.\*|\.\+|\\/.test(s);
const unescapeRegex = (s: string) => s.replace(/\\(.)/g, '$1');

/** Does the app have this exact text (a label, with its {{placeholders}} filled in)? */
function knownText(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  const lower = t.toLowerCase();
  if (typed.has(lower) || envValues.has(lower) || contentLower.has(lower)) return true;
  if (patterns.some((p) => p.test(t))) return true;
  // "Fireball, Spell": a name and a kind joined by a comma, as read out for a result.
  if (t.includes(', ')) return t.split(', ').every(knownText);
  // "Goblin 3": a name with a number.
  const numbered = /^(.*\S)\s+\d+$/.exec(t);
  return numbered ? knownText(numbered[1]!) : false;
}

/** For patterns with wildcards, check that the words in the fixed parts exist in the app. */
function knownWords(text: string): boolean {
  const fixed = unescapeRegex(stripEnv(text)).split(/\.\*|\.\+/);
  return fixed.every((part) => {
    // A phrase from a spell description.
    if (part.trim().length >= 8 && spellText.includes(part.trim().toLowerCase())) return true;
    const words = part.toLowerCase().match(/[a-zà-ž]{3,}/g) ?? [];
    return words.every(
      (w) =>
        enWords.has(w) ||
        contentWords.has(w) ||
        typed.has(w) ||
        envValues.has(w) ||
        [...typed, ...envValues].some((x) => x.split(/\s+/).includes(w)),
    );
  });
}

// --- the checks --------------------------------------------------------------------------------

describe('Maestro flows', () => {
  it('has the six flows from the plan and a shared create-character subflow', () => {
    expect(topFlows.sort()).toEqual(
      [
        'backup-roundtrip.yaml',
        'cast-spell-concentration.yaml',
        'combat-round.yaml',
        'create-character-quick.yaml',
        'level-up.yaml',
        'search-compendium.yaml',
      ].sort(),
    );
    expect(subflows).toContain('subflows/create-character.yaml');
  });

  it('the config lists exactly the flows that exist', () => {
    expect(config.flows).toEqual(['*.yaml']);
    expect([...config.executionOrder.flowsOrder].sort()).toEqual(
      topFlows.map((f) => f.replace('.yaml', '')).sort(),
    );
  });

  it.each(flows.map((f) => [f.file, f] as const))('%s is well formed', (_name, f) => {
    expect(f.header.appId).toBe('${APP_ID}');
    expect(Array.isArray(f.commands)).toBe(true);
    expect(f.commands.length).toBeGreaterThan(2);
    for (const c of f.commands) {
      const [name] = asObject(c);
      expect([
        'launchApp',
        'tapOn',
        'inputText',
        'hideKeyboard',
        'assertVisible',
        'assertNotVisible',
        'scrollUntilVisible',
        'longPressOn',
        'runFlow',
        'back',
        'stopApp',
      ]).toContain(name);
    }
  });

  it('every top flow starts with a clean launch or runs after one', () => {
    for (const f of topFlows.map(load)) {
      const [first, arg] = asObject(f.commands[0]!);
      expect(first).toBe('launchApp');
      expect((arg as { clearState?: boolean }).clearState).toBe(true);
    }
  });

  it('every flow ends with a check, so it cannot pass by doing nothing', () => {
    for (const f of topFlows.map(load)) {
      const [last] = asObject(f.commands[f.commands.length - 1]!);
      expect(['assertVisible', 'assertNotVisible']).toContain(last);
    }
  });

  it('every id exists in the app', () => {
    const problems: string[] = [];
    for (const f of flows) {
      for (const c of f.commands) {
        for (const s of selectors(c)) {
          if (s.id && !testIds.has(s.id)) problems.push(`${f.file}: no testID "${s.id}"`);
        }
      }
    }
    expect(problems).toEqual([]);
    expect(prefixed).toContain('sheet-tab');
  });

  it('every text a flow taps or expects exists in the app', () => {
    const problems: string[] = [];
    for (const f of flows) {
      for (const c of f.commands) {
        for (const s of selectors(c)) {
          if (!s.text) continue;
          const ok = isRegex(s.text)
            ? knownWords(s.text)
            : knownText(stripEnv(s.text)) || knownText(unescapeRegex(s.text));
          if (!ok) problems.push(`${f.file}: "${s.text}"`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('subflows get every variable they use, and run files exist', () => {
    for (const f of flows) {
      for (const c of f.commands) {
        const [name, arg] = asObject(c);
        if (name !== 'runFlow') continue;
        const o = arg as { file: string; env?: Record<string, string> };
        expect(fs.existsSync(path.join(dir, o.file))).toBe(true);
        const sub = fs.readFileSync(path.join(dir, o.file), 'utf8');
        const used = [...sub.matchAll(/\$\{([A-Z_]+)\}/g)]
          .map((m) => m[1]!)
          .filter((v) => v !== 'APP_ID');
        for (const v of new Set(used)) expect(Object.keys(o.env ?? {})).toContain(v);
      }
    }
  });

  it('the checker really rejects wrong text', () => {
    expect(knownText('Create character')).toBe(true);
    expect(knownText('Creat character')).toBe(false);
    expect(knownText('Add Detect Magic')).toBe(true);
    expect(knownText('Fireball, Spell')).toBe(true);
    expect(knownWords('.*Fighter 1.*')).toBe(true);
    expect(knownWords('.*Figther 1.*')).toBe(false);
  });
});
