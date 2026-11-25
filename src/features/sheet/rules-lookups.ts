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
          stealthDisadvantage: a.stealthDisadvantage === true,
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
    proficiencyChoices: arr(m.proficiencyChoices).map((c) => ({
      choose: num(rec(c).choose, 1),
      from: arr(rec(c).from).filter((p): p is string => typeof p === 'string'),
    })),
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

/**
 * The bundled rules library does not change while the app runs, so what is built from it is kept
 * (per database): the second character with the same race or class costs almost nothing. The kept
 * objects are shared, so nothing may change them; the rules engine only reads them.
 */
const kept = new WeakMap<object, Map<string, unknown>>();
function memo<T>(db: object, key: string, build: () => T): T {
  let store = kept.get(db);
  if (!store) {
    store = new Map();
    kept.set(db, store);
  }
  if (store.has(key)) return store.get(key) as T;
  const value = build();
  store.set(key, value);
  return value;
}

type Levels = [id: string, level: number, info: ClassLevelInfo][];

function classBundle(db: SrdDb, index: string): { info: ClassInfo; levels: Levels } | null {
  return memo(db, `class:${index}`, () => {
    const c = getClasses(db, [index])[0];
    if (!c) return null;
    return {
      info: {
        index: c.index,
        name: c.name,
        hitDie: c.hitDie,
        savingThrows: c.savingThrows,
        proficiencyIndexes: c.proficiencyIndexes,
        multiclass: multiclassInfo(c.multiclassPrereqs),
        spellcastingAbility: ABILITIES.includes(c.spellcastingAbility ?? '')
          ? (c.spellcastingAbility as AbilityKey)
          : null,
      },
      levels: getClassLevels(db, index).map((r): Levels[number] => [r.id, r.level, levelInfo(r)]),
    };
  });
}

function subclassLevels(db: SrdDb, index: string): Levels {
  return memo(db, `subclass:${index}`, () =>
    getSubclassLevels(db, index).map((r): Levels[number] => [r.id, r.level, levelInfo(r)]),
  );
}

function traitInfo(db: SrdDb, index: string) {
  return memo(db, `trait:${index}`, () => {
    const t = getTraits(db, [index])[0];
    if (!t) return null;
    let proficiencies: string[] = [];
    try {
      proficiencies = idxs(rec(JSON.parse(t.data)).proficiencies);
    } catch {
      /* malformed raw data: treat as no proficiencies */
    }
    return { index: t.index, proficiencies };
  });
}

function raceInfo(db: SrdDb, index: string) {
  return memo(db, `race:${index}`, () => {
    const race = getRace(db, index);
    return race
      ? {
          info: {
            index: race.index,
            name: race.name,
            speed: race.speed,
            size: race.size,
            abilityBonuses: race.abilityBonuses,
            traitIndexes: race.traitIndexes,
          },
        }
      : null;
  });
}

function subraceInfo(db: SrdDb, index: string) {
  return memo(db, `subrace:${index}`, () => {
    const s = getSubrace(db, index);
    return s
      ? { index: s.index, abilityBonuses: s.abilityBonuses, traitIndexes: s.traitIndexes }
      : null;
  });
}

function backgroundInfo(db: SrdDb, index: string) {
  return memo(db, `background:${index}`, () => {
    const b = getBackground(db, index);
    return b ? { index: b.index, skillProficiencies: b.skillProficiencies ?? [] } : null;
  });
}

function equipmentFor(db: SrdDb, index: string): EquipmentInfo | null {
  return memo(db, `equipment:${index}`, () => {
    const row = getManyEquipment(db, [index])[0];
    return row ? equipmentInfo(row) : null;
  });
}

/** Load everything deriveCharacter needs for one snapshot. Missing records are simply absent. */
export function loadRulesLookups(db: SrdDb, s: CharacterSnapshot): RulesLookups {
  const out = emptyLookups();

  for (const k of s.classes) {
    const bundle = classBundle(db, k.classIndex);
    if (!bundle) continue;
    out.classes.set(bundle.info.index, bundle.info);
    for (const [id, level, info] of bundle.levels)
      if (level <= k.level) out.classLevels.set(id, info);
    if (k.subclassIndex) {
      for (const [id, level, info] of subclassLevels(db, k.subclassIndex)) {
        if (level <= k.level) out.classLevels.set(id, info);
      }
    }
  }

  const traitIndexes: string[] = [];
  const race = s.raceIndex ? raceInfo(db, s.raceIndex) : null;
  if (race) {
    out.races.set(race.info.index, race.info);
    traitIndexes.push(...race.info.traitIndexes);
  }
  const subrace = s.subraceIndex ? subraceInfo(db, s.subraceIndex) : null;
  if (subrace) {
    out.subraces.set(subrace.index, subrace);
    traitIndexes.push(...subrace.traitIndexes);
  }
  for (const index of traitIndexes) {
    const t = traitInfo(db, index);
    if (t) out.traits.set(t.index, t);
  }

  const background = s.backgroundIndex ? backgroundInfo(db, s.backgroundIndex) : null;
  if (background) out.backgrounds.set(background.index, background);

  for (const item of s.inventory) {
    if (!item.itemIndex) continue;
    const e = equipmentFor(db, item.itemIndex);
    if (e) out.equipment.set(e.index, e);
  }

  return out;
}
