import type * as t from '@/db/srd/schema';

import type { Row } from './types';
import { arr, idx, idxs, joinDesc, num, numOrNull, rec, str, toJson } from './util';

const COPPER_PER: Record<string, number> = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 };

/** Convert a `{quantity, unit}` cost to copper pieces. Unknown units yield null. */
export function costToCp(cost: unknown): number | null {
  const c = rec(cost);
  const unit = COPPER_PER[str(c.unit)];
  const q = numOrNull(c.quantity);
  return unit === undefined || q === null ? null : Math.round(q * unit);
}

const damage = (d: unknown) => {
  const o = rec(d);
  return Object.keys(o).length === 0 ? null : { dice: str(o.damage_dice), type: idx(o.damage_type) };
};

export function normalizeEquipment(raw: unknown[]): Row<typeof t.equipment>[] {
  return raw.map((r) => {
    const o = rec(r);
    const isWeapon = str(o.weapon_category) !== '';
    const isArmor = str(o.armor_category) !== '';
    const armorClass = rec(o.armor_class);
    return {
      index: str(o.index),
      name: str(o.name),
      source: 'srd-5.1',
      data: toJson(o),
      category: idx(o.equipment_category),
      weight: numOrNull(o.weight),
      costCp: costToCp(o.cost),
      weapon: isWeapon
        ? {
            category: str(o.weapon_category),
            melee: str(o.weapon_range) === 'Melee',
            damage: damage(o.damage),
            twoHandedDamage: damage(o.two_handed_damage),
            range: { normal: numOrNull(rec(o.range).normal), long: numOrNull(rec(o.range).long) },
          }
        : null,
      armor: isArmor
        ? {
            category: str(o.armor_category),
            base: num(armorClass.base),
            dexBonus: armorClass.dex_bonus === true,
            maxBonus: numOrNull(armorClass.max_bonus),
            strMinimum: num(o.str_minimum),
            stealthDisadvantage: o.stealth_disadvantage === true,
          }
        : null,
      properties: idxs(o.properties),
    };
  });
}

export function normalizeMagicItems(raw: unknown[]): Row<typeof t.magicItems>[] {
  return raw.map((r) => {
    const o = rec(r);
    const desc = joinDesc(o.desc);
    return {
      index: str(o.index),
      name: str(o.name),
      source: 'srd-5.1',
      data: toJson(o),
      rarity: str(rec(o.rarity).name) || null,
      requiresAttunement: /requires attunement/i.test(arr(o.desc).map(String).join(' ')) ? 1 : 0,
      desc,
    };
  });
}
