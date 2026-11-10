import type * as t from '@/db/srd/schema';

import {
  normalizeBackgrounds,
  normalizeClasses,
  normalizeFeats,
  normalizeFeatures,
  normalizeSubclasses,
} from './classes';
import { normalizeClassLevels } from './class-levels';
import { normalizeEquipment, normalizeMagicItems } from './equipment';
import { normalizeMonsters } from './monsters';
import { normalizeRaces, normalizeSubraces, normalizeTraits } from './races';
import {
  normalizeAbilityScores,
  normalizeAlignments,
  normalizeConditions,
  normalizeDamageTypes,
  normalizeEquipmentCategories,
  normalizeLanguages,
  normalizeMagicSchools,
  normalizeProficiencies,
  normalizeSkills,
  normalizeWeaponProperties,
} from './reference';
import { normalizeRuleSections } from './rules';
import { toSearchRows, type SearchRow } from './search-text';
import { normalizeSpells } from './spells';
import type { Row } from './types';

/** Raw 5e-database files keyed by name without the `5e-SRD-` prefix, e.g. `Classes`, `Spells`. */
export type RawSrd = Record<string, unknown[]>;

export interface SrdContent {
  abilityScores: Row<typeof t.abilityScores>[];
  skills: Row<typeof t.skills>[];
  conditions: Row<typeof t.conditions>[];
  damageTypes: Row<typeof t.damageTypes>[];
  magicSchools: Row<typeof t.magicSchools>[];
  languages: Row<typeof t.languages>[];
  proficiencies: Row<typeof t.proficiencies>[];
  weaponProperties: Row<typeof t.weaponProperties>[];
  alignments: Row<typeof t.alignments>[];
  races: Row<typeof t.races>[];
  subraces: Row<typeof t.subraces>[];
  traits: Row<typeof t.traits>[];
  classes: Row<typeof t.classes>[];
  subclasses: Row<typeof t.subclasses>[];
  classLevels: Row<typeof t.classLevels>[];
  features: Row<typeof t.features>[];
  backgrounds: Row<typeof t.backgrounds>[];
  feats: Row<typeof t.feats>[];
  spells: Row<typeof t.spells>[];
  spellClasses: Row<typeof t.spellClasses>[];
  equipmentCategories: Row<typeof t.equipmentCategories>[];
  equipment: Row<typeof t.equipment>[];
  magicItems: Row<typeof t.magicItems>[];
  monsters: Row<typeof t.monsters>[];
  ruleSections: Row<typeof t.ruleSections>[];
  search: SearchRow[];
  warnings: string[];
}

export function normalizeSrd(raw: RawSrd): SrdContent {
  const warnings: string[] = [];
  const warn = (m: string) => warnings.push(m);
  const get = (k: string): unknown[] => raw[k] ?? [];

  const { spells, spellClasses } = normalizeSpells(get('Spells'));
  const out = {
    abilityScores: normalizeAbilityScores(get('Ability-Scores')),
    skills: normalizeSkills(get('Skills')),
    conditions: normalizeConditions(get('Conditions')),
    damageTypes: normalizeDamageTypes(get('Damage-Types')),
    magicSchools: normalizeMagicSchools(get('Magic-Schools')),
    languages: normalizeLanguages(get('Languages')),
    proficiencies: normalizeProficiencies(get('Proficiencies')),
    weaponProperties: normalizeWeaponProperties(get('Weapon-Properties')),
    alignments: normalizeAlignments(get('Alignments')),
    races: normalizeRaces(get('Races'), warn),
    subraces: normalizeSubraces(get('Subraces')),
    traits: normalizeTraits(get('Traits')),
    classes: normalizeClasses(get('Classes'), warn),
    subclasses: normalizeSubclasses(get('Subclasses')),
    classLevels: normalizeClassLevels(get('Levels')),
    features: normalizeFeatures(get('Features'), warn),
    backgrounds: normalizeBackgrounds(get('Backgrounds'), warn),
    feats: normalizeFeats(get('Feats')),
    spells,
    spellClasses,
    equipmentCategories: normalizeEquipmentCategories(get('Equipment-Categories')),
    equipment: normalizeEquipment(get('Equipment')),
    magicItems: normalizeMagicItems(get('Magic-Items')),
    monsters: normalizeMonsters(get('Monsters')),
    ruleSections: normalizeRuleSections(get('Rule-Sections'), get('Rules')),
  };

  const search: SearchRow[] = [
    ...toSearchRows('spell', out.spells),
    ...toSearchRows('monster', out.monsters.map((m) => ({ ...m, desc: `${m.type ?? ''} ${m.size ?? ''}` }))),
    ...toSearchRows('equipment', out.equipment.map((e) => ({ ...e, desc: e.category }))),
    ...toSearchRows('magic-item', out.magicItems),
    ...toSearchRows('condition', out.conditions),
    ...toSearchRows('rule', out.ruleSections),
    ...toSearchRows('feature', out.features),
    ...toSearchRows('class', out.classes.map((c) => ({ ...c, desc: '' }))),
    ...toSearchRows('race', out.races.map((r) => ({ ...r, desc: '' }))),
    ...toSearchRows('trait', out.traits),
    ...toSearchRows('feat', out.feats),
  ];

  return { ...out, search, warnings };
}
