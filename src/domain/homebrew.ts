/**
 * Homebrew content: the user's own items, spells, features, monsters and conditions.
 * Each kind has a data shape close to the bundled (normalised) rows, validated here.
 */
import { z } from 'zod';

import { parseDice } from '../rules/dice/parse';
import { ParseError } from '../rules/dice/types';

import { HOMEBREW_KINDS } from './enums';

export type HomebrewKind = (typeof HOMEBREW_KINDS)[number];

const ABILITIES = '(?:str|dex|con|int|wis|cha)';
/** Targets the rules engine understands (see src/rules/modifiers.ts). */
export const MODIFIER_TARGET = new RegExp(
  `^(?:ac|speed|initiative|hp_max|attack|damage|spell_dc|spell_attack|save:all|save:${ABILITIES}|ability:${ABILITIES}|check:${ABILITIES}|skill:[a-z-]+|passive:[a-z-]+)$`,
);

export const modifierSchema = z.object({
  target: z.string().regex(MODIFIER_TARGET, 'Unknown modifier target'),
  op: z.enum(['add', 'set', 'min']).default('add'),
  value: z.number().int().min(-30).max(40),
  label: z.string().trim().max(60).default(''),
  note: z.string().trim().max(120).optional(),
  appliesTo: z.enum(['ranged', 'melee', 'dueling']).optional(),
});
export type HomebrewModifier = z.infer<typeof modifierSchema>;

const dice = z
  .string()
  .trim()
  .refine((v) => {
    try {
      parseDice(v);
      return true;
    } catch (e) {
      if (e instanceof ParseError) return false;
      throw e;
    }
  }, 'Not a valid dice expression, for example 1d8 or 2d6+1');

const text = (max = 2000) => z.string().trim().max(max);
const nonNegative = z.number().min(0).max(100000);

const armorSchema = z.object({
  category: z.enum(['Light', 'Medium', 'Heavy', 'Shield']),
  base: z.number().int().min(0).max(30),
  dexBonus: z.boolean().default(true),
  maxBonus: z.number().int().min(0).max(10).nullable().default(null),
  strMinimum: z.number().int().min(0).max(30).default(0),
  stealthDisadvantage: z.boolean().default(false),
});

const weaponSchema = z.object({
  category: z.enum(['Simple', 'Martial']),
  melee: z.boolean().default(true),
  damage: z.object({ dice, type: text(40).min(1) }),
  twoHandedDamage: z
    .object({ dice, type: text(40).min(1) })
    .nullable()
    .default(null),
  range: z
    .object({
      normal: z.number().int().min(0).max(1000).nullable().default(null),
      long: z.number().int().min(0).max(5000).nullable().default(null),
    })
    .default({ normal: null, long: null }),
  properties: z.array(z.string().trim().min(1).max(30)).max(12).default([]),
});

export const itemDataSchema = z.object({
  desc: text().default(''),
  /** Equipment category index such as "adventuring-gear", "weapon" or "armor". */
  category: text(60).min(1).default('adventuring-gear'),
  weight: nonNegative.nullable().default(null),
  costCp: z.number().int().min(0).max(100_000_000).nullable().default(null),
  armor: armorSchema.nullable().default(null),
  weapon: weaponSchema.nullable().default(null),
  magic: z
    .object({ rarity: text(30).default('common'), requiresAttunement: z.boolean().default(false) })
    .nullable()
    .default(null),
  /** Bonuses that apply while the item is equipped. */
  modifiers: z.array(modifierSchema).max(12).default([]),
});

export const spellDataSchema = z.object({
  level: z.number().int().min(0).max(9),
  school: text(30).default(''),
  castingTime: text(60).default('1 action'),
  range: text(60).default('Self'),
  duration: text(60).default('Instantaneous'),
  concentration: z.boolean().default(false),
  ritual: z.boolean().default(false),
  components: z
    .array(z.enum(['V', 'S', 'M']))
    .max(3)
    .default([]),
  material: text(300).nullable().default(null),
  desc: text(6000).min(1, 'Describe the spell'),
  higherLevel: text(2000).nullable().default(null),
  damage: z
    .object({ dice, type: text(40).default('') })
    .nullable()
    .default(null),
  /** Index of the classes that can learn it, for example ["wizard"]. */
  classIndexes: z.array(z.string().trim().min(1).max(30)).max(12).default([]),
});

export const featureDataSchema = z.object({
  desc: text(4000).default(''),
  modifiers: z.array(modifierSchema).max(12).default([]),
  resource: z
    .object({
      name: text(60).min(1),
      max: z.number().int().min(1).max(99),
      resetOn: z.enum(['short', 'long']).default('long'),
    })
    .nullable()
    .default(null),
});

const abilityScore = z.number().int().min(1).max(30);

export const monsterDataSchema = z.object({
  desc: text(2000).default(''),
  size: text(20).default('Medium'),
  type: text(40).default('humanoid'),
  alignment: text(40).default('unaligned'),
  cr: z.number().min(0).max(30).default(0),
  xp: z.number().int().min(0).max(1_000_000).nullable().default(null),
  ac: z.number().int().min(0).max(40).default(10),
  hp: z.number().int().min(1).max(10000).default(1),
  hpDice: dice.nullable().default(null),
  speed: z.record(z.string().max(20), z.string().max(30)).default({ walk: '30 ft.' }),
  stats: z
    .object({
      str: abilityScore,
      dex: abilityScore,
      con: abilityScore,
      int: abilityScore,
      wis: abilityScore,
      cha: abilityScore,
    })
    .default({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }),
  actions: z
    .array(z.object({ name: text(60).min(1), desc: text(1000).default('') }))
    .max(20)
    .default([]),
});

export const conditionDataSchema = z.object({
  desc: text(4000).min(1, 'Describe the condition'),
});

const name = z.string().trim().min(1, 'A name is required').max(80);

export const homebrewInputSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('item'), name, data: itemDataSchema }),
  z.object({ kind: z.literal('spell'), name, data: spellDataSchema }),
  z.object({ kind: z.literal('feature'), name, data: featureDataSchema }),
  z.object({ kind: z.literal('monster'), name, data: monsterDataSchema }),
  z.object({ kind: z.literal('condition'), name, data: conditionDataSchema }),
]);

export type HomebrewInput = z.input<typeof homebrewInputSchema>;
export type HomebrewParsed = z.output<typeof homebrewInputSchema>;

export type ItemData = z.output<typeof itemDataSchema>;
export type SpellData = z.output<typeof spellDataSchema>;
export type FeatureData = z.output<typeof featureDataSchema>;
export type MonsterData = z.output<typeof monsterDataSchema>;
export type ConditionData = z.output<typeof conditionDataSchema>;

const DATA_SCHEMAS = {
  item: itemDataSchema,
  spell: spellDataSchema,
  feature: featureDataSchema,
  monster: monsterDataSchema,
  condition: conditionDataSchema,
} as const;

/** Validate stored data for a kind. Returns null when it does not fit the current schema. */
export function parseHomebrewData(
  kind: HomebrewKind,
  data: unknown,
): HomebrewParsed['data'] | null {
  const r = DATA_SCHEMAS[kind].safeParse(data);
  return r.success ? r.data : null;
}

/** Reference to a homebrew entry: `hb:<id>`. */
export const homebrewRef = (id: string): string => `hb:${id}`;

/** The first readable problem of a failed validation, e.g. "level: Too small". */
export function firstIssue(error: { issues: { path: PropertyKey[]; message: string }[] }): string {
  const issue = error.issues[0];
  if (!issue) return 'Invalid homebrew.';
  const path = issue.path.filter((p) => p !== 'data').join('.');
  return path ? `${path}: ${issue.message}` : issue.message;
}

export type HomebrewValidation =
  { ok: true; value: HomebrewParsed } | { ok: false; message: string };

/** Check an entry without saving it, for showing problems while the user edits a form. */
export function validateHomebrew(input: unknown): HomebrewValidation {
  const r = homebrewInputSchema.safeParse(input);
  return r.success ? { ok: true, value: r.data } : { ok: false, message: firstIssue(r.error) };
}
