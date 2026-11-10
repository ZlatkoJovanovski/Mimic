/**
 * Normalise Open5e (api v2) documents into the same SRD schema rows.
 * Supported kinds: spells, creatures (monsters), magic items. Other kinds (species, classes,
 * backgrounds, feats) are vendored but not imported yet.
 *
 * Ids are namespaced "<document>:<slug>" so they never collide with SRD ids.
 */
import type * as t from '@/db/srd/schema';

import type { Row } from '../srd-normalize/types';
import {
  arr,
  bit,
  num,
  numOrNull,
  rec,
  str,
  strOrNull,
  toJson,
} from '../srd-normalize/util';
import { toSearchRows, type SearchRow } from '../srd-normalize/search-text';

export interface Open5eDocument {
  /** Document key, e.g. "tob-2023". Stored as `source`. */
  key: string;
  /** Fixture arrays by model file name: Spell, Creature, CreatureAction, CreatureTrait, MagicItem. */
  files: Record<string, unknown[]>;
}

export interface Open5eContent {
  spells: Row<typeof t.spells>[];
  spellClasses: Row<typeof t.spellClasses>[];
  monsters: Row<typeof t.monsters>[];
  magicItems: Row<typeof t.magicItems>[];
  search: SearchRow[];
}

/** "tob-2023_abominable-beauty" -> "tob-2023:abominable-beauty". */
export const namespacedIndex = (doc: string, pk: unknown): string => {
  const raw = typeof pk === 'string' ? pk : String(pk);
  const prefix = `${doc}_`;
  return `${doc}:${raw.startsWith(prefix) ? raw.slice(prefix.length) : raw}`;
};

const CASTING_TIMES: Record<string, string> = {
  action: '1 action',
  'bonus-action': '1 bonus action',
  reaction: '1 reaction',
  minute: '1 minute',
};

/** Fields already stored in normalised columns; omitted from the raw data blob. */
const SPELL_COLUMNS = [
  'name', 'desc', 'higher_level', 'level', 'classes', 'document', 'school', 'casting_time',
  'range', 'range_text', 'duration', 'concentration', 'ritual', 'verbal', 'somatic', 'material',
  'material_specified',
];
const MONSTER_COLUMNS = [
  'name', 'document', 'illustration', 'category', 'subcategory', 'armor_class', 'hit_points',
  'hit_dice', 'challenge_rating', 'type', 'size', 'experience_points_integer', 'walk', 'swim', 'fly',
  'climb', 'burrow', 'ability_score_strength', 'ability_score_dexterity', 'ability_score_constitution',
  'ability_score_intelligence', 'ability_score_wisdom', 'ability_score_charisma',
];
/**
 * Keep only meaningful fields: drops null, empty, false values and anything already stored
 * in a normalised column, so the shipped database stays small.
 */
function compact(f: Record<string, unknown>, omit: string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(f)) {
    if (omit.includes(k)) continue;
    if (v === null || v === undefined || v === '' || v === false) continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out;
}

/** "srd_wizard" and "wizard" both mean the wizard class. */
const classIndex = (v: string) => v.replace(/^srd_/, '').replace(/^srd-/, '');

function spellRows(doc: Open5eDocument, spells: Row<typeof t.spells>[], spellClasses: Row<typeof t.spellClasses>[]) {
  for (const r of doc.files.Spell ?? []) {
    const o = rec(r);
    const f = rec(o.fields);
    const index = namespacedIndex(doc.key, o.pk);
    const classes = arr(f.classes).filter((c): c is string => typeof c === 'string').map(classIndex);
    const components = [
      ...(f.verbal === true ? ['V'] : []),
      ...(f.somatic === true ? ['S'] : []),
      ...(f.material === true ? ['M'] : []),
    ];
    spells.push({
      index,
      name: str(f.name),
      source: doc.key,
      data: toJson(compact(f, SPELL_COLUMNS)),
      level: num(f.level),
      school: strOrNull(f.school),
      castingTime: CASTING_TIMES[str(f.casting_time)] ?? strOrNull(f.casting_time),
      range: strOrNull(f.range_text) ?? (f.range !== null && f.range !== undefined ? `${String(f.range)} feet` : null),
      duration: strOrNull(f.duration),
      concentration: bit(f.concentration),
      ritual: bit(f.ritual),
      components,
      material: strOrNull(f.material_specified),
      desc: str(f.desc).trim(),
      higherLevel: strOrNull(f.higher_level),
      damage: strOrNull(f.damage_roll) ? [{ dice: str(f.damage_roll), types: arr(f.damage_types) }] : null,
      dc: strOrNull(f.saving_throw_ability) ? { ability: str(f.saving_throw_ability) } : null,
      classIndexes: classes,
      subclassIndexes: [],
    });
    for (const c of classes) spellClasses.push({ spellIndex: index, classIndex: c });
  }
}

function crToNumber(v: unknown): number {
  return num(v, 0);
}

function speeds(f: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of ['walk', 'swim', 'fly', 'climb', 'burrow']) {
    const n = numOrNull(f[k]);
    if (n !== null && n > 0) out[k] = `${n} ft.`;
  }
  return out;
}

function monsterRows(doc: Open5eDocument, monsters: Row<typeof t.monsters>[]) {
  // Group traits and actions by parent creature so the full stat block is kept in `data`.
  const group = (file: string) => {
    const m = new Map<string, Record<string, unknown>[]>();
    for (const r of doc.files[file] ?? []) {
      const f = rec(rec(r).fields);
      const parent = str(f.parent);
      m.set(parent, [...(m.get(parent) ?? []), f]);
    }
    return m;
  };
  const actions = group('CreatureAction');
  const traits = group('CreatureTrait');

  for (const r of doc.files.Creature ?? []) {
    const o = rec(r);
    const f = rec(o.fields);
    const pk = str(o.pk);
    monsters.push({
      index: namespacedIndex(doc.key, pk),
      name: str(f.name),
      source: doc.key,
      data: toJson({
        ...compact(f, MONSTER_COLUMNS),
        traits: (traits.get(pk) ?? []).map((x) => compact(x, ['parent'])),
        actions: (actions.get(pk) ?? []).map((x) => compact(x, ['parent', 'order_in_statblock'])),
      }),
      cr: crToNumber(f.challenge_rating),
      xp: numOrNull(f.experience_points_integer),
      type: strOrNull(f.type),
      size: strOrNull(f.size),
      ac: numOrNull(f.armor_class),
      hp: numOrNull(f.hit_points),
      hpDice: strOrNull(f.hit_dice),
      speed: speeds(f),
      stats: {
        str: num(f.ability_score_strength, 10),
        dex: num(f.ability_score_dexterity, 10),
        con: num(f.ability_score_constitution, 10),
        int: num(f.ability_score_intelligence, 10),
        wis: num(f.ability_score_wisdom, 10),
        cha: num(f.ability_score_charisma, 10),
      },
    });
  }
}

function magicItemRows(doc: Open5eDocument, items: Row<typeof t.magicItems>[]) {
  for (const r of doc.files.MagicItem ?? []) {
    const o = rec(r);
    const f = rec(o.fields);
    if (str(o.pk) === '') continue;
    items.push({
      index: namespacedIndex(doc.key, o.pk),
      name: str(f.name),
      source: doc.key,
      data: toJson(compact(f, ['name', 'desc', 'document', 'rarity', 'requires_attunement'])),
      rarity: strOrNull(f.rarity),
      requiresAttunement: bit(f.requires_attunement),
      desc: str(f.desc).trim(),
    });
  }
}

export function normalizeOpen5e(docs: Open5eDocument[]): Open5eContent {
  const spells: Row<typeof t.spells>[] = [];
  const spellClasses: Row<typeof t.spellClasses>[] = [];
  const monsters: Row<typeof t.monsters>[] = [];
  const magicItems: Row<typeof t.magicItems>[] = [];
  for (const doc of docs) {
    spellRows(doc, spells, spellClasses);
    monsterRows(doc, monsters);
    magicItemRows(doc, magicItems);
  }
  // Open5e search bodies are truncated: names and the opening text are enough, and it keeps the index small.
  const short = <T extends { desc?: string | null }>(rows: (T & { index: string; name: string })[]) =>
    rows.map((r) => ({ ...r, desc: (r.desc ?? '').slice(0, 400) }));
  const search: SearchRow[] = [
    ...toSearchRows('spell', short(spells)),
    ...toSearchRows('monster', monsters.map((m) => ({ ...m, desc: `${m.type ?? ''} ${m.size ?? ''}` }))),
    ...toSearchRows('magic-item', short(magicItems)),
  ];
  return { spells, spellClasses, monsters, magicItems, search };
}
