/** Class resources (rage, ki, sorcery points, ...): their maximums and when they come back. */
import type { AbilityKey } from '@/domain/enums';

export type ResetOn = 'short' | 'long';

export interface ResourceDef {
  key: string;
  name: string;
  max: number;
  resetOn: ResetOn;
  classIndex: string;
}

export interface ResourceClassInput {
  classIndex: string;
  level: number;
  /** `class_specific` of this class's level row (rage_count, ki_points, ...). */
  classSpecific: Record<string, unknown> | null;
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** The unlimited rage of a level 20 barbarian is stored as 9999 in the data. */
const UNLIMITED = 9999;

/**
 * The resources a character gets from their classes. Maximums come from the class tables where
 * the SRD lists them, and from the class descriptions otherwise (Second Wind, Wild Shape,
 * Lay on Hands, Divine Sense, Bardic Inspiration, Arcane Recovery).
 */
export function defaultResources(
  classes: readonly ResourceClassInput[],
  abilityMods: Record<AbilityKey, number>,
): ResourceDef[] {
  const out: ResourceDef[] = [];
  const add = (c: ResourceClassInput, key: string, name: string, max: number, resetOn: ResetOn) => {
    if (max > 0) out.push({ key, name, max, resetOn, classIndex: c.classIndex });
  };

  for (const c of classes) {
    const s = c.classSpecific ?? {};
    switch (c.classIndex) {
      case 'barbarian': {
        const rages = num(s.rage_count);
        if (rages < UNLIMITED) add(c, 'rage', 'Rage', rages, 'long');
        break;
      }
      case 'bard':
        add(
          c,
          'bardic-inspiration',
          'Bardic Inspiration',
          Math.max(1, abilityMods.cha),
          // Font of Inspiration (level 5) makes it return on a short rest.
          c.level >= 5 ? 'short' : 'long',
        );
        break;
      case 'cleric':
        add(c, 'channel-divinity', 'Channel Divinity', num(s.channel_divinity_charges), 'short');
        break;
      case 'druid':
        if (c.level >= 2) add(c, 'wild-shape', 'Wild Shape', 2, 'short');
        break;
      case 'fighter':
        add(c, 'second-wind', 'Second Wind', 1, 'short');
        add(c, 'action-surge', 'Action Surge', num(s.action_surges), 'short');
        add(c, 'indomitable', 'Indomitable', num(s.indomitable_uses), 'long');
        break;
      case 'monk':
        add(c, 'ki', 'Ki points', num(s.ki_points), 'short');
        break;
      case 'paladin':
        add(c, 'lay-on-hands', 'Lay on Hands (hit points)', c.level * 5, 'long');
        add(c, 'divine-sense', 'Divine Sense', 1 + Math.max(0, abilityMods.cha), 'long');
        break;
      case 'sorcerer':
        add(c, 'sorcery-points', 'Sorcery points', num(s.sorcery_points), 'long');
        break;
      case 'wizard':
        add(c, 'arcane-recovery', 'Arcane Recovery', 1, 'long');
        break;
      default:
        break;
    }
  }
  return out;
}

export interface SavedResource {
  key: string;
  current: number;
  maxOverride: number | null;
}

export interface ResourceState extends ResourceDef {
  current: number;
}

/**
 * Merge the defaults with what is saved. A resource that was never used is full; the current value
 * is never above the maximum (a lower maximum after a level change, or a manual override).
 */
export function resolveResources(
  defs: readonly ResourceDef[],
  saved: readonly SavedResource[],
): ResourceState[] {
  return defs.map((d) => {
    const row = saved.find((s) => s.key === d.key);
    const max = row?.maxOverride ?? d.max;
    return { ...d, max, current: row ? Math.max(0, Math.min(row.current, max)) : max };
  });
}

/** The resources that come back on a rest. A long rest restores everything that a short rest does. */
export const resetsOn = (r: { resetOn: ResetOn }, rest: 'short' | 'long'): boolean =>
  rest === 'long' || r.resetOn === 'short';
