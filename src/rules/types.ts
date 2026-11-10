/** Shared result types for the rules engine. Pure TypeScript, no UI or storage imports. */
import type { AbilityKey } from '@/domain/enums';

export interface BreakdownEntry {
  label: string;
  value: number;
}

/** A computed number together with the contributions that make it up. */
export interface Derived {
  value: number;
  breakdown: BreakdownEntry[];
}

/** Sum entries into a Derived. Zero-value entries are dropped unless nothing else remains. */
export function derived(entries: BreakdownEntry[]): Derived {
  const value = entries.reduce((sum, e) => sum + e.value, 0);
  const kept = entries.filter((e) => e.value !== 0);
  return { value, breakdown: kept.length > 0 ? kept : entries.slice(0, 1) };
}

export type ProficiencyLevel = 'none' | 'proficient' | 'expertise';

export const ABILITY_NAMES: Record<AbilityKey, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};
