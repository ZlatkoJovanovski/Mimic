import type * as t from '@/db/srd/schema';

import type { Row } from './types';
import { arr, bit, idx, idxs, joinDesc, num, rec, str, strOrNull, toJson } from './util';

export interface SpellRows {
  spells: Row<typeof t.spells>[];
  spellClasses: Row<typeof t.spellClasses>[];
}

export function normalizeSpells(raw: unknown[]): SpellRows {
  const spells: Row<typeof t.spells>[] = [];
  const spellClasses: Row<typeof t.spellClasses>[] = [];
  for (const r of raw) {
    const o = rec(r);
    const index = str(o.index);
    const classIndexes = idxs(o.classes);
    spells.push({
      index,
      name: str(o.name),
      source: 'srd-5.1',
      data: toJson(o),
      level: num(o.level),
      school: idx(o.school) || null,
      castingTime: strOrNull(o.casting_time),
      range: strOrNull(o.range),
      duration: strOrNull(o.duration),
      concentration: bit(o.concentration),
      ritual: bit(o.ritual),
      components: arr(o.components).filter((c): c is string => typeof c === 'string'),
      material: strOrNull(o.material),
      desc: joinDesc(o.desc),
      higherLevel: joinDesc(o.higher_level) || null,
      damage: o.damage ?? null,
      dc: o.dc ?? null,
      classIndexes,
      subclassIndexes: idxs(o.subclasses),
    });
    for (const c of classIndexes) spellClasses.push({ spellIndex: index, classIndex: c });
  }
  return { spells, spellClasses };
}
