import { z } from 'zod';

import { contentRefSchema } from './content-ref';
import {
  ABILITY_METHODS,
  PROFICIENCY_KINDS,
  PROFICIENCY_LEVELS,
  PROFICIENCY_SOURCES,
} from './enums';

const score = z.number().int().min(1).max(30);
const nonNegative = z.number().int().min(0);

export const abilityScoresSchema = z.object({
  str: score,
  dex: score,
  con: score,
  int: score,
  wis: score,
  cha: score,
});
export type AbilityScores = z.infer<typeof abilityScoresSchema>;

export const customBackgroundSchema = z.object({
  name: z.string().trim().min(1).max(80),
  skills: z.array(z.string()).max(4).default([]),
  tools: z.array(z.string()).default([]),
  languages: z.array(z.string()).default([]),
  feature: z.string().default(''),
});

export const classEntrySchema = z.object({
  classRef: contentRefSchema,
  subclassRef: contentRefSchema.nullish(),
  level: z.number().int().min(1).max(20),
  /** HP rolled or averaged for each level above 1 (the first level is maximum). */
  hpRolls: z.array(z.number().int().min(1)).default([]),
});
export type ClassEntry = z.infer<typeof classEntrySchema>;

const choiceEntrySchema = z.object({ key: z.string().min(1), value: z.unknown() });
const proficiencyEntrySchema = z.object({
  kind: z.enum(PROFICIENCY_KINDS),
  ref: z.string().min(1),
  level: z.enum(PROFICIENCY_LEVELS).default('proficient'),
  source: z.enum(PROFICIENCY_SOURCES),
});

const inventoryEntrySchema = z.object({
  itemRef: contentRefSchema.nullish(),
  customName: z.string().nullish(),
  quantity: z.number().int().min(1).default(1),
  equipped: z.boolean().default(false),
});

const spellEntrySchema = z.object({
  spellRef: contentRefSchema,
  classRef: contentRefSchema,
  prepared: z.boolean().default(true),
  alwaysPrepared: z.boolean().default(false),
});

const currencySchema = z.object({
  cp: nonNegative.default(0),
  sp: nonNegative.default(0),
  ep: nonNegative.default(0),
  gp: nonNegative.default(0),
  pp: nonNegative.default(0),
});

/** Everything needed to create a character in one go (the creation wizard's output). */
export const newCharacterSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  campaignId: z.string().nullish(),
  raceRef: contentRefSchema.nullish(),
  subraceRef: contentRefSchema.nullish(),
  backgroundRef: contentRefSchema.nullish(),
  customBackground: customBackgroundSchema.nullish(),
  alignment: z.string().nullish(),
  /** Base ability scores, before racial bonuses. */
  abilities: abilityScoresSchema.default({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }),
  abilityMethod: z.enum(ABILITY_METHODS).default('manual'),
  classes: z.array(classEntrySchema).min(1, 'At least one class is required'),
  hpCurrent: nonNegative.default(0),
  xp: nonNegative.default(0),
  currency: currencySchema.default({ cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }),
  choices: z.array(choiceEntrySchema).default([]),
  proficiencies: z.array(proficiencyEntrySchema).default([]),
  /** Starting equipment. */
  inventory: z.array(inventoryEntrySchema).default([]),
  /** Known and prepared spells, including cantrips. */
  spells: z.array(spellEntrySchema).default([]),
});
export type NewCharacter = z.input<typeof newCharacterSchema>;
export type ParsedNewCharacter = z.output<typeof newCharacterSchema>;

/** Fields that can be edited after creation. Every field is optional. */
export const characterPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    campaignId: z.string().nullable(),
    raceRef: contentRefSchema.nullable(),
    subraceRef: contentRefSchema.nullable(),
    backgroundRef: contentRefSchema.nullable(),
    customBackground: customBackgroundSchema.nullable(),
    alignment: z.string().nullable(),
    xp: nonNegative,
    str: score,
    dex: score,
    con: score,
    int: score,
    wis: score,
    cha: score,
    abilityMethod: z.enum(ABILITY_METHODS),
    hpCurrent: nonNegative,
    hpTemp: nonNegative,
    hpMaxOverride: nonNegative.nullable(),
    deathSuccess: z.number().int().min(0).max(3),
    deathFail: z.number().int().min(0).max(3),
    inspiration: z.number().int().min(0).max(1),
    exhaustion: z.number().int().min(0).max(6),
    concentrationSpellRef: contentRefSchema.nullable(),
    cp: nonNegative,
    sp: nonNegative,
    ep: nonNegative,
    gp: nonNegative,
    pp: nonNegative,
    portraitUri: z.string().nullable(),
    appearanceNotes: z.string(),
  })
  .partial();
export type CharacterPatch = z.infer<typeof characterPatchSchema>;

/** One line of the character list. */
export interface CharacterSummary {
  id: string;
  name: string;
  raceRef: string | null;
  classes: { classRef: string; subclassRef: string | null; level: number }[];
  totalLevel: number;
  hpCurrent: number;
  campaignId: string | null;
  updatedAt: number;
}
