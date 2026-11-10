import type { UnarmoredFormula } from '../armor-class';
import type { Modifier } from '../modifiers';
import { getEffect, type EffectContext } from './registry';

export interface ResolvedEffects {
  modifiers: Modifier[];
  unarmored: UnarmoredFormula[];
  hpPerLevel: { label: string; value: number; classIndex?: string }[];
  jackOfAllTrades: boolean;
  remarkableAthlete: boolean;
  /** Feature indexes that were recognised (the rest are text only). */
  applied: string[];
}

/**
 * Turn the character's active feature/trait indexes into concrete modifiers and flags.
 * Duplicate indexes (e.g. the same feature granted twice) apply once.
 */
export function resolveEffects(activeIndexes: string[], ctx: EffectContext): ResolvedEffects {
  const out: ResolvedEffects = {
    modifiers: [],
    unarmored: [],
    hpPerLevel: [],
    jackOfAllTrades: false,
    remarkableAthlete: false,
    applied: [],
  };
  const seen = new Set<string>();
  for (const index of activeIndexes) {
    if (seen.has(index)) continue;
    seen.add(index);
    const def = getEffect(index);
    if (!def) continue;
    out.applied.push(index);
    if (def.unarmored) out.unarmored.push(def.unarmored);
    if (def.hpPerLevel)
      out.hpPerLevel.push({
        label: def.label,
        value: def.hpPerLevel,
        ...(def.hpClass && { classIndex: def.hpClass }),
      });
    if (def.jackOfAllTrades) out.jackOfAllTrades = true;
    if (def.remarkableAthlete) out.remarkableAthlete = true;
    if (def.modifiers) out.modifiers.push(...def.modifiers(ctx));
  }
  // Two fighting-style features can grant the same style (fighter + paladin multiclass): it still
  // only applies once, so identical labelled modifiers are collapsed.
  const unique = new Map<string, Modifier>();
  for (const m of out.modifiers) unique.set(`${m.target}|${m.op}|${m.label}`, m);
  out.modifiers = [...unique.values()];
  return out;
}
