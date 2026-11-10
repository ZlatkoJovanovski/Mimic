/**
 * Effects registry: SRD feature and trait indexes that change numbers on the sheet.
 * Anything not listed here is shown as text only. Indexes were checked against the vendored
 * 5e-database 2014 data (features and traits).
 */
import type { AbilityKey } from '@/domain/enums';

import type { UnarmoredFormula } from '../armor-class';
import type { Modifier } from '../modifiers';

export interface EffectContext {
  /** Wearing body armor (not a shield). */
  armored: boolean;
  heavyArmor: boolean;
  shield: boolean;
  level: number;
  proficiencyBonus: number;
  abilityMods: Record<AbilityKey, number>;
  /** `class_specific` of the highest class level reached per class, e.g. monk unarmored_movement. */
  classSpecific: Record<string, Record<string, unknown>>;
}

export interface EffectDef {
  label: string;
  /** Replaces 10 + Dex when no armor is worn. */
  unarmored?: UnarmoredFormula;
  /** Extra HP per character level. */
  hpPerLevel?: number;
  /** Count only levels in this class (Draconic Resilience: sorcerer levels). Default: all levels. */
  hpClass?: string;
  /** Half proficiency on checks you are not proficient in, rounded down (Jack of All Trades). */
  jackOfAllTrades?: boolean;
  /** Half proficiency rounded up on Str, Dex and Con checks (Remarkable Athlete). */
  remarkableAthlete?: boolean;
  modifiers?: (ctx: EffectContext) => Modifier[];
}

const defense: EffectDef = {
  label: 'Fighting Style: Defense',
  modifiers: (c) =>
    c.armored ? [{ target: 'ac', op: 'add', value: 1, label: 'Fighting Style: Defense' }] : [],
};

const archery: EffectDef = {
  label: 'Fighting Style: Archery',
  modifiers: () => [
    {
      target: 'attack',
      op: 'add',
      value: 2,
      label: 'Fighting Style: Archery',
      note: 'ranged weapon attacks',
      appliesTo: 'ranged',
    },
  ],
};

const dueling: EffectDef = {
  label: 'Fighting Style: Dueling',
  modifiers: () => [
    {
      target: 'damage',
      op: 'add',
      value: 2,
      label: 'Fighting Style: Dueling',
      note: 'one-handed melee, no other weapon',
      appliesTo: 'dueling',
    },
  ],
};

const EFFECTS: Record<string, EffectDef> = {
  // Unarmored Defense and Draconic Resilience
  'barbarian-unarmored-defense': { label: 'Unarmored Defense (Barbarian)', unarmored: 'barbarian' },
  'monk-unarmored-defense': { label: 'Unarmored Defense (Monk)', unarmored: 'monk' },
  'draconic-resilience': {
    label: 'Draconic Resilience',
    unarmored: 'draconic',
    hpPerLevel: 1,
    hpClass: 'sorcerer',
  },

  // Racial toughness
  'dwarven-toughness': { label: 'Dwarven Toughness', hpPerLevel: 1 },

  // Proficiency tricks
  'jack-of-all-trades': { label: 'Jack of All Trades', jackOfAllTrades: true },
  'remarkable-athlete': { label: 'Remarkable Athlete', remarkableAthlete: true },

  // Fighting styles (fighter, paladin and ranger use different slugs for the same style)
  'fighter-fighting-style-defense': defense,
  'fighting-style-defense': defense,
  'ranger-fighting-style-defense': defense,
  'fighter-fighting-style-archery': archery,
  'ranger-fighting-style-archery': archery,
  'fighter-fighting-style-dueling': dueling,
  'fighting-style-dueling': dueling,
  'ranger-fighting-style-dueling': dueling,

  // Speed
  'fast-movement': {
    label: 'Fast Movement',
    modifiers: (c) =>
      c.heavyArmor ? [] : [{ target: 'speed', op: 'add', value: 10, label: 'Fast Movement' }],
  },
  'unarmored-movement-1': unarmoredMovement(),
  'unarmored-movement-2': unarmoredMovement(),

  // Paladin: add Charisma modifier (minimum +1) to all saving throws
  'aura-of-protection': {
    label: 'Aura of Protection',
    modifiers: (c) => [
      {
        target: 'save:all',
        op: 'add',
        value: Math.max(1, c.abilityMods.cha),
        label: 'Aura of Protection',
      },
    ],
  },
};

function unarmoredMovement(): EffectDef {
  return {
    label: 'Unarmored Movement',
    modifiers: (c) => {
      const bonus = Number(c.classSpecific.monk?.unarmored_movement ?? 0);
      return !c.armored && !c.shield && bonus > 0
        ? [{ target: 'speed', op: 'add', value: bonus, label: 'Unarmored Movement' }]
        : [];
    },
  };
}

export const hasEffect = (index: string): boolean => index in EFFECTS;
export const getEffect = (index: string): EffectDef | undefined => EFFECTS[index];
export const EFFECT_INDEXES: string[] = Object.keys(EFFECTS);
