import type * as t from '@/db/srd/schema';

import type { Row } from './types';
import { arr, num, numOrNull, rec, str, toJson } from './util';

const speedMap = (v: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(rec(v))) if (typeof val === 'string') out[k] = val;
  return out;
};

export function normalizeMonsters(raw: unknown[]): Row<typeof t.monsters>[] {
  return raw.map((r) => {
    const o = rec(r);
    return {
      index: str(o.index),
      name: str(o.name),
      source: 'srd-5.1',
      data: toJson(o),
      cr: num(o.challenge_rating),
      xp: numOrNull(o.xp),
      type: str(o.type) || null,
      size: str(o.size) || null,
      ac: numOrNull(rec(arr(o.armor_class)[0]).value),
      hp: numOrNull(o.hit_points),
      hpDice: str(o.hit_dice) || null,
      speed: speedMap(o.speed),
      stats: {
        str: num(o.strength, 10),
        dex: num(o.dexterity, 10),
        con: num(o.constitution, 10),
        int: num(o.intelligence, 10),
        wis: num(o.wisdom, 10),
        cha: num(o.charisma, 10),
      },
    };
  });
}
