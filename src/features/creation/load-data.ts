/** Loads what the creation wizard needs about a class or race from the SRD database. */
import { arr, isRec, num, rec, str } from '@/data/srd-normalize/util';
import { getClass, getClassLevel, listSubclasses } from '@/db/srd/repos/classes';
import type { SrdDb } from '@/db/srd/repos/common';
import { listLanguages } from '@/db/srd/repos/conditions';
import { getEquipment } from '@/db/srd/repos/equipment';
import { listFeatures } from '@/db/srd/repos/features';
import { getBackground, getRace, listSubraces } from '@/db/srd/repos/races';
import { listSpells } from '@/db/srd/repos/spells';
import type { Choice } from '@/domain/srd';
import { needsSubclassAtLevel1 } from '@/rules/quick-build';

import type { ClassCreationData, RaceCreationData } from './draft';

const asChoices = (v: unknown): Choice[] => arr(v).filter(isRec) as unknown as Choice[];
const asChoice = (v: unknown): Choice | null =>
  isRec(v) && Array.isArray(v.options) ? (v as unknown as Choice) : null;

/** "Any language" prompts are stored as a reference to the whole list; expand them to real options. */
function expandLists(db: SrdDb, choice: Choice | null): Choice | null {
  if (!choice) return null;
  if (choice.options.length === 1 && choice.options[0]!.ref.includes('/languages')) {
    return {
      ...choice,
      options: listLanguages(db)
        .filter((l) => l.index !== 'common')
        .map((l) => ({ ref: l.index, label: l.name })),
    };
  }
  return choice;
}

export function loadClassCreationData(db: SrdDb, classIndex: string): ClassCreationData | null {
  const cls = getClass(db, classIndex);
  if (!cls) return null;
  const equipment = rec(cls.startingEquipment);
  const level1 = getClassLevel(db, cls.index, 1);
  return {
    index: cls.index,
    name: cls.name,
    hitDie: cls.hitDie,
    proficiencyChoices: asChoices(cls.proficiencyChoices),
    featureChoices: listFeatures(db, { classIndex: cls.index, subclassIndex: null, maxLevel: 1 })
      .map((f) => asChoice(f.choice))
      .filter((c): c is Choice => c !== null),
    equipmentChoices: asChoices(equipment.choices),
    fixedEquipment: arr(equipment.fixed).map((e) => ({
      ref: str(rec(e).ref),
      count: num(rec(e).count, 1),
    })),
    level1Subclasses: needsSubclassAtLevel1(cls.index)
      ? listSubclasses(db, cls.index).map((s) => ({ index: s.index, name: s.name }))
      : [],
    spellcastingAbility: cls.spellcastingAbility,
    cantripsKnown: level1?.cantripsKnown ?? 0,
    spellsKnown: level1?.spellsKnown ?? null,
    slots: level1?.spellSlots?.[0] ?? 0,
  };
}

export function loadRaceCreationData(db: SrdDb, raceIndex: string): RaceCreationData | null {
  const race = getRace(db, raceIndex);
  if (!race) return null;
  return {
    index: race.index,
    name: race.name,
    abilityBonuses: race.abilityBonuses,
    abilityBonusChoice: asChoice(race.abilityBonusChoice),
    languageChoice: expandLists(db, asChoice(race.languageChoice)),
    subraces: listSubraces(db, race.index).map((s) => ({
      index: s.index,
      name: s.name,
      abilityBonuses: s.abilityBonuses,
    })),
  };
}

/** Armor category ("Light", "Medium", "Heavy", "Shield") of an equipment index, if it is armor. */
export function armorCategoryLookup(db: SrdDb): (index: string) => string | undefined {
  return (index) => {
    const armor = rec(getEquipment(db, index)?.armor);
    const category = str(armor.category);
    return category === '' ? undefined : category;
  };
}

export interface BackgroundCreationData {
  index: string;
  name: string;
  /** Skill proficiency refs such as "skill-insight". */
  skills: string[];
  languageChoice: Choice | null;
  desc: string;
}

export function loadBackgroundCreationData(
  db: SrdDb,
  index: string,
): BackgroundCreationData | null {
  const bg = getBackground(db, index);
  if (!bg) return null;
  return {
    index: bg.index,
    name: bg.name,
    skills: bg.skillProficiencies ?? [],
    languageChoice: expandLists(db, asChoice(bg.languageChoice)),
    desc: bg.desc ?? '',
  };
}

/** SRD cantrips and level 1 spells a class can pick from (SRD content only). */
export function loadClassSpellOptions(db: SrdDb, classIndex: string) {
  const pick = (level: number) =>
    listSpells(db, { classIndex, level, source: 'srd-5.1' }).map((s) => ({
      ref: `srd:${s.index}`,
      label: s.name,
    }));
  return { cantrips: pick(0), level1: pick(1) };
}
