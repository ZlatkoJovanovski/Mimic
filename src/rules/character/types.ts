/**
 * Input and output types of deriveCharacter. Pure data: the app builds a CharacterSnapshot from
 * database rows and RulesLookups from SRD rows; the rules layer never touches storage.
 */
import type { AbilityKey } from '@/domain/enums';

import type { ArmorInfo } from '../armor-class';
import type { DerivedAttack, WeaponInfo } from '../attacks';
import type { Coins, EncumbranceResult, EncumbranceVariant } from '../encumbrance';
import type { Modifier } from '../modifiers';
import type { Derived, ProficiencyLevel } from '../types';
import type { XpProgress } from '../xp';

export type Abilities = Record<AbilityKey, number>;

export interface SnapshotClass {
  /** SRD class index, e.g. "fighter" (no `srd:` prefix). */
  classIndex: string;
  subclassIndex: string | null;
  level: number;
  /** See MaxHpInput.rolls: starting class covers levels 2+, other classes cover levels 1+. */
  hpRolls: number[];
}

export interface SnapshotItem {
  itemIndex: string | null;
  name: string;
  quantity: number;
  weightEach: number | null;
  equipped: boolean;
  attuned: boolean;
}

export interface SnapshotProficiency {
  kind: 'skill' | 'save' | 'tool' | 'armor' | 'weapon' | 'language' | 'instrument';
  ref: string;
  level: 'proficient' | 'expertise';
  source: string;
}

export interface CharacterSnapshot {
  name: string;
  raceIndex: string | null;
  subraceIndex: string | null;
  backgroundIndex: string | null;
  customBackground: {
    name: string;
    skills: string[];
    tools: string[];
    languages: string[];
    feature: string;
  } | null;
  /** Base scores before racial bonuses. */
  abilities: Abilities;
  /** The starting class first. */
  classes: SnapshotClass[];
  /** Deterministic choice keys, e.g. `race:half-elf:ability`, `level:fighter:4:asi`, `class:fighter:1:fighting-style`. */
  choices: Record<string, unknown>;
  /** Chosen and custom proficiencies (fixed ones come from SRD data). */
  proficiencies: SnapshotProficiency[];
  modifiers: Modifier[];
  inventory: SnapshotItem[];
  coins: Coins;
  hp: { current: number; temp: number; maxOverride: number | null };
  xp: number;
  settings: { encumbranceVariant: EncumbranceVariant; coinWeight: boolean };
}

// --- SRD lookups -----------------------------------------------------------------------------

export interface ClassInfo {
  index: string;
  name: string;
  hitDie: number;
  savingThrows: string[];
  proficiencyIndexes: string[];
  spellcastingAbility: AbilityKey | null;
  /** Multiclass rules: ability minimums (choose 0 = all required, 1 = any one) and proficiencies gained. */
  multiclass?: {
    choose: number;
    abilities: { ability: string; min: number }[];
    proficiencies: string[];
    /** Skills to pick from when taking a first level in the class. */
    proficiencyChoices?: { choose: number; from: string[] }[];
  };
}

export interface RaceInfo {
  index: string;
  name: string;
  speed: number;
  size: string;
  abilityBonuses: { ability: string; bonus: number }[];
  traitIndexes: string[];
}

export interface SubraceInfo {
  index: string;
  abilityBonuses: { ability: string; bonus: number }[];
  traitIndexes: string[];
}

export interface TraitInfo {
  index: string;
  /** Fixed proficiencies the trait grants, e.g. Keen Senses -> "skill-perception". */
  proficiencies: string[];
}

export interface BackgroundInfo {
  index: string;
  /** Skill proficiency indexes such as "skill-insight". */
  skillProficiencies: string[];
}

export interface EquipmentInfo {
  index: string;
  name: string;
  category: string;
  weight: number | null;
  armor: (ArmorInfo & { strMinimum?: number }) | null;
  weapon: WeaponInfo | null;
}

export interface ClassLevelInfo {
  classIndex: string;
  subclassIndex: string | null;
  level: number;
  featureIndexes: string[];
  classSpecific: Record<string, unknown> | null;
  spellSlots: number[] | null;
  cantripsKnown: number | null;
  spellsKnown: number | null;
}

export interface RulesLookups {
  classes: Map<string, ClassInfo>;
  races: Map<string, RaceInfo>;
  subraces: Map<string, SubraceInfo>;
  traits: Map<string, TraitInfo>;
  backgrounds: Map<string, BackgroundInfo>;
  equipment: Map<string, EquipmentInfo>;
  /** Keyed "<class>-<level>" and "<class>-<subclass>-<level>". */
  classLevels: Map<string, ClassLevelInfo>;
}

export const emptyLookups = (): RulesLookups => ({
  classes: new Map(),
  races: new Map(),
  subraces: new Map(),
  traits: new Map(),
  backgrounds: new Map(),
  equipment: new Map(),
  classLevels: new Map(),
});

// --- Output ----------------------------------------------------------------------------------

export interface DerivedAbility {
  score: Derived;
  modifier: number;
  /** A plain ability check: the modifier plus manual bonuses for this ability's checks. */
  check: Derived;
  /** Disadvantage on this ability's checks (armor without proficiency, for Strength and Dexterity). */
  disadvantage?: boolean;
}

export interface DerivedSave extends Derived {
  proficient: boolean;
  disadvantage?: boolean;
}

export interface DerivedSkill extends Derived {
  ability: AbilityKey;
  level: ProficiencyLevel;
  passive: number;
  /** Disadvantage on this skill's checks (heavy armor and Stealth, for example). */
  disadvantage?: boolean;
}

/** Consequences of what the character wears. */
export interface ArmorPenalties {
  /** Names of worn armor or shields the character is not proficient with. */
  notProficient: string[];
  /** Worn armor that gives disadvantage on Stealth checks. */
  stealthDisadvantage: boolean;
  /** Without proficiency, Strength and Dexterity checks, saves and attacks have disadvantage. */
  disadvantage: boolean;
  /** Without proficiency the character cannot cast spells. */
  spellcastingBlocked: boolean;
}

export interface DerivedSpellcasting {
  classIndex: string;
  ability: AbilityKey;
  dc: Derived;
  attack: Derived;
}

export interface DerivedSheet {
  name: string;
  totalLevel: number;
  proficiencyBonus: Derived;
  abilities: Record<AbilityKey, DerivedAbility>;
  saves: Record<AbilityKey, DerivedSave>;
  skills: Record<string, DerivedSkill>;
  initiative: Derived;
  passivePerception: number;
  armorClass: Derived;
  armorPenalties: ArmorPenalties;
  speed: Derived;
  hp: { max: Derived; current: number; temp: number };
  hitDice: { die: number; count: number }[];
  spellcasting: DerivedSpellcasting[];
  /** Weapon attacks for equipped weapons, plus an unarmed strike. */
  attacks: DerivedAttack[];
  proficiencies: {
    armor: string[];
    weapons: string[];
    tools: string[];
    languages: string[];
    instruments: string[];
  };
  /** Active class features and racial traits, in the order they were gained. */
  features: string[];
  /** Subset of `features` that change numbers (see the effects registry). */
  appliedEffects: string[];
  encumbrance: EncumbranceResult & { carried: number };
  xp: XpProgress;
  /** Things the caller should know about, e.g. a lookup that was missing. */
  warnings: string[];
}
