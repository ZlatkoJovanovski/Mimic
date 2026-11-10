import type * as t from '@/db/srd/schema';

import type { Row } from './types';
import { arr, idx, idxs, num, numOrNull, rec, toJson } from './util';

/**
 * One row per class level (and per subclass level).
 * id = "<class>-<level>" or "<class>-<subclass>-<level>".
 */
export function normalizeClassLevels(raw: unknown[]): Row<typeof t.classLevels>[] {
  return raw.map((r) => {
    const o = rec(r);
    const classIndex = idx(o.class);
    const subclassIndex = idx(o.subclass) || null;
    const level = num(o.level);
    const sc = rec(o.spellcasting);
    const hasSlots = Object.keys(sc).some((k) => k.startsWith('spell_slots_level_'));
    return {
      id: subclassIndex ? `${classIndex}-${subclassIndex}-${level}` : `${classIndex}-${level}`,
      classIndex,
      subclassIndex,
      level,
      profBonus: numOrNull(o.prof_bonus),
      featureIndexes: idxs(o.features),
      spellSlots: hasSlots ? Array.from({ length: 9 }, (_, i) => num(sc[`spell_slots_level_${i + 1}`])) : null,
      cantripsKnown: numOrNull(sc.cantrips_known),
      spellsKnown: numOrNull(sc.spells_known),
      classSpecific: Object.keys(rec(o.class_specific)).length > 0 ? rec(o.class_specific) : null,
      abilityScoreBonuses: numOrNull(o.ability_score_bonuses),
      source: 'srd-5.1',
      data: toJson(o),
    };
  });
}

/** Number of features granted at each level for a class, for quick checks. */
export function featureCount(rows: { classIndex: string; level: number; featureIndexes: string[] }[]) {
  const out = new Map<string, number>();
  for (const r of rows) out.set(`${r.classIndex}-${r.level}`, arr(r.featureIndexes).length);
  return out;
}
