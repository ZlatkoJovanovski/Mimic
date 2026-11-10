/** Builds the pure rules lookups (src/rules/character/types.ts) from SRD database rows. */
import { arr, idxs, isRec, num, numOrNull, rec, str } from '@/data/srd-normalize/util';
import { getClasses, getClassLevels, getSubclassLevels } from '@/db/srd/repos/classes';
import type { SrdDb } from '@/db/srd/repos/common';
import { getManyEquipment } from '@/db/srd/repos/equipment';
import { getBackground, getRace, getSubrace, getTraits } from '@/db/srd/repos/races';
import type { AbilityKey } from '@/domain/enums';
import type { WeaponInfo } from '@/rules/attacks';
import {
  emptyLookups,
  type CharacterSnapshot,
  type ClassInfo,
  type ClassLevelInfo,
  type EquipmentInfo,
  type RulesLookups,
} from '@/rules/character/types';

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

function equipmentInfo(row: ReturnType<typeof getManyEquipment>[number]): EquipmentInfo {
  const a = rec(row.armor);
  const hasArmor = isRec(row.armor) && Object.keys(a).length > 0;
  return {
    index: row.index,
    name: row.name,
    category: row.category,
    weight: row.weight,
    armor: hasArmor
      ? {
          name: row.name,
          category: str(a.category),
          base: num(a.base),
          dexBonus: a.dexBonus === true,
          maxBonus: numOrNull(a.maxBonus),
          strMinimum: num(a.strMinimum),
        }
      : null,
    weapon: weaponInfo(row),
  };
}

function multiclassInfo(raw: unknown): ClassInfo['multiclass'] {
  const m = rec(raw);
  return {
    choose: num(m.choose, 0),
    abilities: arr(m.abilities).map((a) => ({
      ability: str(rec(a).ability),
      min: num(rec(a).min),
    })),
    proficiencies: arr(m.proficiencies).filter((p): p is string => typeof p === 'string'),
  };
}

function weaponInfo(row: ReturnType<typeof getManyEquipment>[number]): WeaponInfo | null {
  const w = rec(row.weapon);
  if (!isRec(row.weapon) || Object.keys(w).length === 0) return null;
  const dmg = (v: unknown) => {
    const d = rec(v);
    return str(d.dice) ? { dice: str(d.dice), type: str(d.type) } : null;
  };
  return {
    category: str(w.category),
    melee: w.melee === true,
    damage: dmg(w.damage),
    twoHandedDamage: dmg(w.twoHandedDamage),
    range: { normal: numOrNull(rec(w.range).normal), long: numOrNull(rec(w.range).long) },
    properties: row.properties ?? [],
  };
}

export function levelInfo(r: ReturnType<typeof getClassLevels>[number]): ClassLevelInfo {
  return {
    classIndex: r.classIndex,
    subclassIndex: r.subclassIndex,
    level: r.level,
    featureIndexes: r.featureIndexes,
    classSpecific: r.classSpecific,
    spellSlots: r.spellSlots,
    cantripsKnown: r.cantripsKnown,
    spellsKnown: r.spellsKnown,
  };
}

/** Load everything deriveCharacter needs for one snapshot. Missing records are simply absent. */
export function loadRulesLookups(db: SrdDb, s: CharacterSnapshot): RulesLookups {
  const out = emptyLookups();

  for (const c of getClasses(
    db,
    s.classes.map((x) => x.classIndex),
  )) {
    out.classes.set(c.index, {
      index: c.index,
      name: c.name,
      hitDie: c.hitDie,
      savingThrows: c.savingThrows,
      proficiencyIndexes: c.proficiencyIndexes,
      multiclass: multiclassInfo(c.multiclassPrereqs),
      spellcastingAbility: ABILITIES.includes(c.spellcastingAbility ?? '')
        ? (c.spellcastingAbility as AbilityKey)
        : null,
    });
  }

  for (const c of s.classes) {
    for (const row of getClassLevels(db, c.classIndex)) {
      if (row.level <= c.level) out.classLevels.set(row.id, levelInfo(row));
    }
    if (c.subclassIndex) {
      for (const row of getSubclassLevels(db, c.subclassIndex)) {
        if (row.level <= c.level) out.classLevels.set(row.id, levelInfo(row));
      }
    }
  }

  const traitIndexes: string[] = [];
  const race = s.raceIndex ? getRace(db, s.raceIndex) : undefined;
  if (race) {
    out.races.set(race.index, {
      index: race.index,
      name: race.name,
      speed: race.speed,
      size: race.size,
      abilityBonuses: race.abilityBonuses,
      traitIndexes: race.traitIndexes,
    });
    traitIndexes.push(...race.traitIndexes);
  }
  const subrace = s.subraceIndex ? getSubrace(db, s.subraceIndex) : undefined;
  if (subrace) {
    out.subraces.set(subrace.index, {
      index: subrace.index,
      abilityBonuses: subrace.abilityBonuses,
      traitIndexes: subrace.traitIndexes,
    });
    traitIndexes.push(...subrace.traitIndexes);
  }
  for (const t of getTraits(db, traitIndexes)) {
    let proficiencies: string[] = [];
    try {
      proficiencies = idxs(rec(JSON.parse(t.data)).proficiencies);
    } catch {
      /* malformed raw data: treat as no proficiencies */
    }
    out.traits.set(t.index, { index: t.index, proficiencies });
  }

  const background = s.backgroundIndex ? getBackground(db, s.backgroundIndex) : undefined;
  if (background) {
    out.backgrounds.set(background.index, {
      index: background.index,
      skillProficiencies: background.skillProficiencies ?? [],
    });
  }

  const itemIndexes = s.inventory.map((i) => i.itemIndex).filter((i): i is string => !!i);
  for (const e of getManyEquipment(db, itemIndexes)) out.equipment.set(e.index, equipmentInfo(e));

  return out;
}
