import type * as t from '@/db/srd/schema';

import { normalizeChoice } from './choices';
import type { Row } from './types';
import { arr, idx, idxs, joinDesc, num, rec, str, toJson, type Warn } from './util';

const bonuses = (v: unknown) =>
  arr(v).map((b) => ({ ability: idx(rec(b).ability_score), bonus: num(rec(b).bonus) }));

const base = (o: Record<string, unknown>) => ({
  index: str(o.index),
  name: str(o.name),
  source: 'srd-5.1',
  data: toJson(o),
});

export function normalizeRaces(raw: unknown[], warn: Warn): Row<typeof t.races>[] {
  return raw.map((r) => {
    const o = rec(r);
    const id = str(o.index);
    return {
      ...base(o),
      speed: num(o.speed, 30),
      size: str(o.size, 'Medium'),
      abilityBonuses: bonuses(o.ability_bonuses),
      abilityBonusChoice: normalizeChoice(`race:${id}:ability`, o.ability_bonus_options, warn),
      languageChoice: normalizeChoice(`race:${id}:language`, o.language_options, warn),
      traitIndexes: idxs(o.traits),
    };
  });
}

export function normalizeSubraces(raw: unknown[]): Row<typeof t.subraces>[] {
  return raw.map((r) => {
    const o = rec(r);
    return {
      ...base(o),
      raceIndex: idx(o.race),
      abilityBonuses: bonuses(o.ability_bonuses),
      traitIndexes: idxs(o.racial_traits),
    };
  });
}

export function normalizeTraits(raw: unknown[]): Row<typeof t.traits>[] {
  return raw.map((r) => {
    const o = rec(r);
    return { ...base(o), desc: joinDesc(o.desc), raceIndexes: idxs(o.races) };
  });
}
