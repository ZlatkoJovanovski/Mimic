import { ABILITY_KEYS, type AbilityKey } from '@/domain/enums';

import { averageHpPerLevel, hpGain } from './hp';
import type { ClassInfo, ClassLevelInfo, SnapshotClass } from './character/types';
import { ABILITY_NAMES } from './types';

/** Level at which each SRD class chooses its subclass. */
export const SUBCLASS_LEVEL: Record<string, number> = {
  cleric: 1,
  sorcerer: 1,
  warlock: 1,
  druid: 2,
  wizard: 2,
  barbarian: 3,
  bard: 3,
  fighter: 3,
  monk: 3,
  paladin: 3,
  ranger: 3,
  rogue: 3,
};

const DEFAULT_ASI_LEVELS = [4, 8, 12, 16, 19];
const ASI_LEVELS: Record<string, number[]> = {
  fighter: [4, 6, 8, 12, 14, 16, 19],
  rogue: [4, 8, 10, 12, 16, 19],
};

/** Class levels at which the character gains an Ability Score Improvement (or a feat). */
export const asiLevelsFor = (classIndex: string): number[] =>
  ASI_LEVELS[classIndex] ?? DEFAULT_ASI_LEVELS;
export const isAsiLevel = (classIndex: string, classLevel: number): boolean =>
  asiLevelsFor(classIndex).includes(classLevel);

export const MAX_TOTAL_LEVEL = 20;
export const MAX_ABILITY_SCORE = 20;

export interface LevelUpInput {
  /** The character's classes before levelling. */
  classes: SnapshotClass[];
  /** Final ability scores (base, racial, improvements and items). */
  scores: Record<AbilityKey, number>;
  /** The class to gain a level in: one the character has, or a new one (multiclassing). */
  classIndex: string;
  classInfo: Map<string, ClassInfo>;
  /** Progression rows: what the target class gains at the new level, and what it had before. */
  newLevelRow: ClassLevelInfo | null;
  previousLevelRow: ClassLevelInfo | null;
  /** Subclasses available for the target class (for the subclass prompt). */
  subclassOptions: string[];
}

export interface LevelUpPlan {
  classIndex: string;
  /** Level in this class after levelling. */
  newClassLevel: number;
  /** Character level after levelling. */
  newTotalLevel: number;
  isNewClass: boolean;
  /** Reasons the level cannot be taken. Empty when allowed. */
  blockedReasons: string[];
  hp: { hitDie: number; average: number };
  subclass: { required: boolean; options: string[] };
  /** An Ability Score Improvement (or feat) is gained at this level. */
  asi: boolean;
  /** Armor, weapon and tool proficiencies gained when taking a first level in a new class. */
  proficienciesGained: string[];
  /** Skills to choose when taking a first level in a new class (Bard, Ranger, Rogue). */
  skillChoices: { choose: number; from: string[] }[];
  /** Feature indexes gained at this level. */
  features: string[];
  cantripsGained: number;
  spellsGained: number;
}

/** Why a character may not take a level in `target`: all current classes and the new one need 13s. */
export function multiclassBlockers(
  classes: SnapshotClass[],
  scores: Record<AbilityKey, number>,
  target: string,
  info: Map<string, ClassInfo>,
): string[] {
  const reasons: string[] = [];
  const check = (classIndex: string) => {
    const c = info.get(classIndex);
    const req = c?.multiclass;
    if (!c || !req || req.abilities.length === 0) return;
    const met = (a: { ability: string; min: number }) => scores[a.ability as AbilityKey] >= a.min;
    const ok = req.choose === 0 ? req.abilities.every(met) : req.abilities.some(met);
    if (ok) return;
    const needs = req.abilities
      .map((a) => `${ABILITY_NAMES[a.ability as AbilityKey] ?? a.ability} ${a.min}`)
      .join(req.choose === 0 ? ' and ' : ' or ');
    reasons.push(`${c.name} needs ${needs} to multiclass.`);
  };
  classes.forEach((c) => check(c.classIndex));
  check(target);
  return [...new Set(reasons)];
}

/** Work out what taking a level in a class involves. Pure. */
export function planLevelUp(i: LevelUpInput): LevelUpPlan {
  const existing = i.classes.find((c) => c.classIndex === i.classIndex);
  const isNewClass = !existing;
  const totalLevel = i.classes.reduce((sum, c) => sum + c.level, 0);
  const newClassLevel = (existing?.level ?? 0) + 1;
  const info = i.classInfo.get(i.classIndex);
  const blockedReasons: string[] = [];

  if (!info) blockedReasons.push('That class is not available.');
  if (totalLevel >= MAX_TOTAL_LEVEL) blockedReasons.push('Characters cannot go above level 20.');
  if (isNewClass)
    blockedReasons.push(...multiclassBlockers(i.classes, i.scores, i.classIndex, i.classInfo));
  if (!i.newLevelRow && info && totalLevel < MAX_TOTAL_LEVEL)
    blockedReasons.push('No level data for this class.');

  const subclassLevel = SUBCLASS_LEVEL[i.classIndex];
  const hasSubclass = !!existing?.subclassIndex;
  const prevSlots = i.previousLevelRow;
  const next = i.newLevelRow;

  return {
    classIndex: i.classIndex,
    newClassLevel,
    newTotalLevel: totalLevel + 1,
    isNewClass,
    blockedReasons,
    hp: { hitDie: info?.hitDie ?? 8, average: averageHpPerLevel(info?.hitDie ?? 8) },
    subclass: {
      required:
        subclassLevel !== undefined &&
        newClassLevel === subclassLevel &&
        !hasSubclass &&
        i.subclassOptions.length > 0,
      options: i.subclassOptions,
    },
    asi: isAsiLevel(i.classIndex, newClassLevel),
    proficienciesGained: isNewClass ? (info?.multiclass?.proficiencies ?? []) : [],
    skillChoices: isNewClass ? (info?.multiclass?.proficiencyChoices ?? []) : [],
    features: next?.featureIndexes ?? [],
    cantripsGained: Math.max(0, (next?.cantripsKnown ?? 0) - (prevSlots?.cantripsKnown ?? 0)),
    spellsGained: Math.max(0, (next?.spellsKnown ?? 0) - (prevSlots?.spellsKnown ?? 0)),
  };
}

// --- Hit points ---------------------------------------------------------------------------------

/**
 * The new hit point roll list for a class entry. Rolls are positional (see MaxHpInput), so earlier
 * levels that were never recorded are filled with the average before the new value is added.
 */
export function appendHpRoll(
  existing: number[],
  newClassLevel: number,
  isStartingClass: boolean,
  hitDie: number,
  value: number,
): number[] {
  const expected = isStartingClass ? newClassLevel - 2 : newClassLevel - 1; // rolls before this level
  const filled = [...existing];
  while (filled.length < expected) filled.push(averageHpPerLevel(hitDie));
  filled.length = Math.max(expected, 0);
  return [...filled, value];
}

/** Hit points gained by this level for a given die result (or the average), with Constitution. */
export const levelHpGain = (hitDie: number, conMod: number, roll?: number): number =>
  hpGain(hitDie, conMod, roll);

// --- Ability Score Improvement --------------------------------------------------------------------

export type AsiChoice = Partial<Record<AbilityKey, number>>;

/** An ASI is +2 to one ability or +1 to two, never taking a score above 20. Returns an error text or null. */
export function validateAsi(scores: Record<AbilityKey, number>, choice: AsiChoice): string | null {
  const entries = Object.entries(choice).filter(([, v]) => (v ?? 0) !== 0) as [
    AbilityKey,
    number,
  ][];
  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  if (entries.some(([a, v]) => !ABILITY_KEYS.includes(a) || v < 1 || v > 2))
    return 'Each increase is +1 or +2.';
  if (total !== 2) return 'Spend exactly 2 points.';
  if (entries.some(([a, v]) => scores[a] + v > MAX_ABILITY_SCORE))
    return 'A score cannot go above 20.';
  return null;
}
