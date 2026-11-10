/** Pure filter state for the compendium list screens. */
import type { EquipmentFilter } from '@/db/srd/repos/equipment';
import type { MagicItemFilter } from '@/db/srd/repos/magic-items';
import type { MonsterFilter } from '@/db/srd/repos/monsters';
import type { SpellFilter } from '@/db/srd/repos/spells';

const SRD_SOURCE = 'srd-5.1';

// --- Spells ----------------------------------------------------------------------------------

export interface SpellFilterState {
  query: string;
  classIndex: string | null;
  level: number | null;
  school: string | null;
  concentration: boolean;
  ritual: boolean;
  srdOnly: boolean;
}

export const initialSpellFilters: SpellFilterState = {
  query: '',
  classIndex: null,
  level: null,
  school: null,
  concentration: false,
  ritual: false,
  srdOnly: false,
};

export type SpellFilterAction =
  | { type: 'query'; value: string }
  | { type: 'class'; value: string | null }
  | { type: 'level'; value: number | null }
  | { type: 'school'; value: string | null }
  | { type: 'toggle'; key: 'concentration' | 'ritual' | 'srdOnly' }
  | { type: 'reset' };

export function spellFilterReducer(s: SpellFilterState, a: SpellFilterAction): SpellFilterState {
  switch (a.type) {
    case 'query':
      return { ...s, query: a.value };
    case 'class':
      return { ...s, classIndex: s.classIndex === a.value ? null : a.value };
    case 'level':
      return { ...s, level: s.level === a.value ? null : a.value };
    case 'school':
      return { ...s, school: s.school === a.value ? null : a.value };
    case 'toggle':
      return { ...s, [a.key]: !s[a.key] };
    case 'reset':
      return initialSpellFilters;
  }
}

export function toSpellFilter(s: SpellFilterState): SpellFilter {
  return {
    ...(s.query.trim() && { query: s.query }),
    ...(s.classIndex && { classIndex: s.classIndex }),
    ...(s.level !== null && { level: s.level }),
    ...(s.school && { school: s.school }),
    ...(s.concentration && { concentration: true }),
    ...(s.ritual && { ritual: true }),
    ...(s.srdOnly && { source: SRD_SOURCE }),
  };
}

// --- Monsters --------------------------------------------------------------------------------

export interface CrRange {
  id: string;
  min?: number;
  max?: number;
}

/** Challenge rating presets (fractions are real CR values). */
export const CR_RANGES: CrRange[] = [
  { id: 'low', max: 0.5 },
  { id: '1-4', min: 1, max: 4 },
  { id: '5-10', min: 5, max: 10 },
  { id: '11-16', min: 11, max: 16 },
  { id: '17+', min: 17 },
];

export const MONSTER_TYPES = [
  'aberration',
  'beast',
  'celestial',
  'construct',
  'dragon',
  'elemental',
  'fey',
  'fiend',
  'giant',
  'humanoid',
  'monstrosity',
  'ooze',
  'plant',
  'undead',
] as const;

export interface MonsterFilterState {
  query: string;
  cr: string | null;
  type: string | null;
  srdOnly: boolean;
}

export const initialMonsterFilters: MonsterFilterState = {
  query: '',
  cr: null,
  type: null,
  srdOnly: false,
};

export type MonsterFilterAction =
  | { type: 'query'; value: string }
  | { type: 'cr'; value: string | null }
  | { type: 'monsterType'; value: string | null }
  | { type: 'toggle'; key: 'srdOnly' }
  | { type: 'reset' };

export function monsterFilterReducer(
  s: MonsterFilterState,
  a: MonsterFilterAction,
): MonsterFilterState {
  switch (a.type) {
    case 'query':
      return { ...s, query: a.value };
    case 'cr':
      return { ...s, cr: s.cr === a.value ? null : a.value };
    case 'monsterType':
      return { ...s, type: s.type === a.value ? null : a.value };
    case 'toggle':
      return { ...s, srdOnly: !s.srdOnly };
    case 'reset':
      return initialMonsterFilters;
  }
}

export function toMonsterFilter(s: MonsterFilterState): MonsterFilter {
  const range = CR_RANGES.find((r) => r.id === s.cr);
  return {
    ...(s.query.trim() && { query: s.query }),
    ...(range?.min !== undefined && { minCr: range.min }),
    ...(range?.max !== undefined && { maxCr: range.max }),
    ...(s.type && { type: s.type }),
    ...(s.srdOnly && { source: SRD_SOURCE }),
  };
}

// --- Equipment and magic items ---------------------------------------------------------------

export interface SimpleFilterState {
  query: string;
  /** Equipment category index, or magic item rarity. */
  option: string | null;
  srdOnly: boolean;
}

export const initialSimpleFilters: SimpleFilterState = { query: '', option: null, srdOnly: false };

export type SimpleFilterAction =
  | { type: 'query'; value: string }
  | { type: 'option'; value: string | null }
  | { type: 'toggle'; key: 'srdOnly' }
  | { type: 'reset' };

export function simpleFilterReducer(
  s: SimpleFilterState,
  a: SimpleFilterAction,
): SimpleFilterState {
  switch (a.type) {
    case 'query':
      return { ...s, query: a.value };
    case 'option':
      return { ...s, option: s.option === a.value ? null : a.value };
    case 'toggle':
      return { ...s, srdOnly: !s.srdOnly };
    case 'reset':
      return initialSimpleFilters;
  }
}

export const toEquipmentFilter = (s: SimpleFilterState): EquipmentFilter => ({
  ...(s.query.trim() && { query: s.query }),
  ...(s.option && { category: s.option }),
});

export const toMagicItemFilter = (s: SimpleFilterState): MagicItemFilter => ({
  ...(s.query.trim() && { query: s.query }),
  ...(s.option && { rarity: s.option }),
  ...(s.srdOnly && { source: SRD_SOURCE }),
});

export const MAGIC_RARITIES = ['common', 'uncommon', 'rare', 'very-rare', 'legendary', 'artifact'];
