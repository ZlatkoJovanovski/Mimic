import type { AbilityKey } from '@/domain/enums';
import { ABILITY_KEYS } from '@/domain/enums';

import { abilityModifier } from '../abilities';
import { unarmedStrike, weaponAttack, type DerivedAttack } from '../attacks';
import { armorClass } from '../armor-class';
import { resolveEffects } from '../effects/apply';
import { hasEffect } from '../effects/registry';
import { carriedWeight, encumbrance } from '../encumbrance';
import { hitDicePool, maxHp } from '../hp';
import { applyModifiers, modifiersFor, type Modifier } from '../modifiers';
import { proficiencyBonus } from '../proficiency';
import { savingThrow } from '../saves';
import { checkBonus, passiveScore, SKILL_ABILITY } from '../skills';
import { derived, ABILITY_NAMES, type BreakdownEntry, type ProficiencyLevel } from '../types';
import { xpProgress } from '../xp';
import {
  type Abilities,
  type ArmorPenalties,
  type CharacterSnapshot,
  type DerivedAbility,
  type DerivedSave,
  type DerivedSheet,
  type DerivedSkill,
  type DerivedSpellcasting,
  type EquipmentInfo,
  type RulesLookups,
} from './types';

const ARMOR_CATEGORIES = ['Light', 'Medium', 'Heavy'];
const PHYSICAL: AbilityKey[] = ['str', 'dex', 'con'];

const stripSkill = (s: string) => s.replace(/^skill-/, '');
const levelOf = (rows: ProficiencyLevel[]): ProficiencyLevel =>
  rows.includes('expertise') ? 'expertise' : rows.includes('proficient') ? 'proficient' : 'none';

/** Every string anywhere inside a choice value (choices may be arrays or objects). */
function collectStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => collectStrings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => collectStrings(x, out));
  return out;
}

/** The proficiency indexes that cover a piece of armor ("all-armor" covers everything). */
const ARMOR_PROFICIENCY: Record<string, string> = {
  Light: 'light-armor',
  Medium: 'medium-armor',
  Heavy: 'heavy-armor',
  Shield: 'shields',
};

function armorPenaltiesFor(equipped: EquipmentInfo[], proficient: Set<string>): ArmorPenalties {
  const worn = equipped.filter(
    (e) =>
      e.armor && (ARMOR_CATEGORIES.includes(e.armor.category) || e.armor.category === 'Shield'),
  );
  const notProficient = worn
    .filter((e) => {
      const need = ARMOR_PROFICIENCY[e.armor!.category];
      return !proficient.has('all-armor') && (!need || !proficient.has(need));
    })
    .map((e) => e.name);
  return {
    notProficient,
    stealthDisadvantage: worn.some((e) => e.armor!.stealthDisadvantage === true),
    disadvantage: notProficient.length > 0,
    spellcastingBlocked: notProficient.length > 0,
  };
}

function classifyProficiency(index: string): 'save' | 'skill' | 'armor' | 'tool' | 'weapon' {
  if (index.startsWith('saving-throw-')) return 'save';
  if (index.startsWith('skill-')) return 'skill';
  if (index === 'all-armor' || index === 'shields' || index.endsWith('-armor')) return 'armor';
  if (
    /(-tools?|-supplies|-kit|-set|^vehicles-|^musical-|^playing-)/.test(index) ||
    index === 'thieves-tools'
  )
    return 'tool';
  return 'weapon';
}

/** Ability score increases from `level:<class>:<n>:asi` choices ({ str: 2 } or { str: 1, dex: 1 }). */
function asiIncreases(choices: Record<string, unknown>): Partial<Record<AbilityKey, number>> {
  const total: Partial<Record<AbilityKey, number>> = {};
  for (const [key, value] of Object.entries(choices)) {
    if (!/^level:[^:]+:\d+:asi$/.test(key) || !value || typeof value !== 'object') continue;
    for (const [ability, amount] of Object.entries(value)) {
      if ((ABILITY_KEYS as readonly string[]).includes(ability) && typeof amount === 'number') {
        total[ability as AbilityKey] = (total[ability as AbilityKey] ?? 0) + amount;
      }
    }
  }
  return total;
}

/** Racial bonus picks: `race:<race>:ability` holds ability keys ("str") or { str: 1 }. */
function racialChoiceBonus(
  choices: Record<string, unknown>,
  raceIndex: string | null,
): Partial<Record<AbilityKey, number>> {
  const total: Partial<Record<AbilityKey, number>> = {};
  if (!raceIndex) return total;
  const picked = choices[`race:${raceIndex}:ability`];
  const add = (a: string, amount: number) => {
    if ((ABILITY_KEYS as readonly string[]).includes(a)) {
      total[a as AbilityKey] = (total[a as AbilityKey] ?? 0) + amount;
    }
  };
  if (picked && typeof picked === 'object' && !Array.isArray(picked)) {
    for (const [a, amount] of Object.entries(picked))
      if (typeof amount === 'number') add(a, amount);
  } else {
    for (const a of collectStrings(picked)) add(a, 1);
  }
  return total;
}

/**
 * Compute the complete sheet for a character. Pure and deterministic: the same snapshot and
 * lookups always give the same result, and nothing is read from or written to storage.
 */
export function deriveCharacter(s: CharacterSnapshot, lookups: RulesLookups): DerivedSheet {
  const warnings: string[] = [];
  const classes = s.classes;
  const totalLevel = Math.min(
    20,
    Math.max(
      1,
      classes.reduce((sum, c) => sum + c.level, 0),
    ),
  );
  const pb = proficiencyBonus(totalLevel);
  const firstClass = classes[0] ? lookups.classes.get(classes[0].classIndex) : undefined;
  if (classes[0] && !firstClass) warnings.push(`Unknown class "${classes[0].classIndex}"`);

  const race = s.raceIndex ? lookups.races.get(s.raceIndex) : undefined;
  const subrace = s.subraceIndex ? lookups.subraces.get(s.subraceIndex) : undefined;
  if (s.raceIndex && !race) warnings.push(`Unknown race "${s.raceIndex}"`);

  // --- Features and traits that are active (class features up to each level, racial traits) ---
  const classFeatures: string[] = [];
  const classSpecific: Record<string, Record<string, unknown>> = {};
  for (const c of classes) {
    for (let l = 1; l <= c.level; l++) {
      const base = lookups.classLevels.get(`${c.classIndex}-${l}`);
      if (base) {
        classFeatures.push(...base.featureIndexes);
        if (base.classSpecific) classSpecific[c.classIndex] = base.classSpecific;
      }
      if (c.subclassIndex) {
        classFeatures.push(
          ...(lookups.classLevels.get(`${c.classIndex}-${c.subclassIndex}-${l}`)?.featureIndexes ??
            []),
        );
      }
    }
  }
  const traitIndexes = [...(race?.traitIndexes ?? []), ...(subrace?.traitIndexes ?? [])];
  const chosen = collectStrings(Object.values(s.choices)).filter(hasEffect);
  const features = [...new Set([...traitIndexes, ...classFeatures, ...chosen])];

  // --- Equipment worn ---
  const equipped = s.inventory
    .filter((i) => i.equipped && i.itemIndex)
    .map((i) => lookups.equipment.get(i.itemIndex!))
    .filter((e): e is EquipmentInfo => e !== undefined);
  const body = equipped.find((e) => e.armor && ARMOR_CATEGORIES.includes(e.armor.category));
  const hasShield = equipped.some((e) => e.armor?.category === 'Shield');

  // --- Ability scores ---
  const racial: Partial<Record<AbilityKey, number>> = {};
  for (const b of [...(race?.abilityBonuses ?? []), ...(subrace?.abilityBonuses ?? [])]) {
    racial[b.ability as AbilityKey] = (racial[b.ability as AbilityKey] ?? 0) + b.bonus;
  }
  for (const [k, v] of Object.entries(racialChoiceBonus(s.choices, s.raceIndex))) {
    racial[k as AbilityKey] = (racial[k as AbilityKey] ?? 0) + v;
  }
  const asi = asiIncreases(s.choices);

  const abilities = {} as Record<AbilityKey, DerivedAbility>;
  for (const a of ABILITY_KEYS) {
    const entries: BreakdownEntry[] = [
      { label: 'Base score', value: s.abilities[a] },
      { label: 'Racial bonus', value: racial[a] ?? 0 },
      { label: 'Ability Score Improvements', value: asi[a] ?? 0 },
    ];
    // Primal Champion (Barbarian 20): +4 Strength and Constitution, and their maximum becomes 24.
    const primalChampion = features.includes('primal-champion') && (a === 'str' || a === 'con');
    if (primalChampion) entries.push({ label: 'Primal Champion', value: 4 });
    const cap = primalChampion ? 24 : 20;
    const subtotal = entries.reduce((sum, e) => sum + e.value, 0);
    if (subtotal > cap) entries.push({ label: `Capped at ${cap}`, value: cap - subtotal });
    const score = applyModifiers(derived(entries), modifiersFor(s.modifiers, `ability:${a}`));
    const modifier = abilityModifier(score.value);
    abilities[a] = { score, modifier, check: derived([{ label: 'Modifier', value: modifier }]) };
  }
  const mod = (a: AbilityKey) => abilities[a].modifier;
  const mods = Object.fromEntries(ABILITY_KEYS.map((a) => [a, mod(a)])) as Abilities;

  // --- Effects ---
  const effects = resolveEffects(features, {
    armored: !!body,
    heavyArmor: body?.armor?.category === 'Heavy',
    shield: hasShield,
    level: totalLevel,
    proficiencyBonus: pb,
    abilityMods: mods,
    classSpecific,
  });
  const manual = (target: string): Modifier[] => modifiersFor(s.modifiers, target);
  const fromEffects = (...targets: string[]): Modifier[] =>
    modifiersFor(effects.modifiers, ...targets);

  // --- Proficiencies ---
  const fixed = {
    saves: new Set<string>(),
    skills: new Map<string, ProficiencyLevel[]>(),
    armor: new Set<string>(),
    weapons: new Set<string>(),
    tools: new Set<string>(),
    languages: new Set<string>(),
    instruments: new Set<string>(),
  };
  const addSkill = (index: string, level: ProficiencyLevel) =>
    fixed.skills.set(stripSkill(index), [...(fixed.skills.get(stripSkill(index)) ?? []), level]);

  for (const p of firstClass?.proficiencyIndexes ?? []) {
    const kind = classifyProficiency(p);
    if (kind === 'save') fixed.saves.add(p.replace('saving-throw-', ''));
    else if (kind === 'skill') addSkill(p, 'proficient');
    else if (kind === 'armor') fixed.armor.add(p);
    else if (kind === 'tool') fixed.tools.add(p);
    else fixed.weapons.add(p);
  }
  for (const t of traitIndexes) {
    for (const p of lookups.traits.get(t)?.proficiencies ?? []) {
      const kind = classifyProficiency(p);
      if (kind === 'skill') addSkill(p, 'proficient');
      else if (kind === 'armor') fixed.armor.add(p);
      else if (kind === 'tool') fixed.tools.add(p);
      else if (kind === 'weapon') fixed.weapons.add(p);
    }
  }
  const background = s.backgroundIndex ? lookups.backgrounds.get(s.backgroundIndex) : undefined;
  for (const p of background?.skillProficiencies ?? []) addSkill(p, 'proficient');
  for (const p of s.customBackground?.skills ?? []) addSkill(p, 'proficient');
  for (const t of s.customBackground?.tools ?? []) fixed.tools.add(t);
  for (const l of s.customBackground?.languages ?? []) fixed.languages.add(l);
  for (const p of s.proficiencies) {
    if (p.kind === 'skill') addSkill(p.ref, p.level);
    else if (p.kind === 'save') fixed.saves.add(p.ref);
    else if (p.kind === 'armor') fixed.armor.add(p.ref);
    else if (p.kind === 'weapon') fixed.weapons.add(p.ref);
    else if (p.kind === 'tool') fixed.tools.add(p.ref);
    else if (p.kind === 'language') fixed.languages.add(p.ref);
    else if (p.kind === 'instrument') fixed.instruments.add(p.ref);
  }

  // --- What the worn armor costs ---
  const armorPenalties = armorPenaltiesFor(equipped, fixed.armor);
  const physical = (a: AbilityKey) => a === 'str' || a === 'dex';
  const armorHampers = (a: AbilityKey) => armorPenalties.disadvantage && physical(a);

  // Plain ability checks: the modifier plus manual bonuses, with the armor disadvantage flag.
  for (const a of ABILITY_KEYS) {
    const ab = abilities[a];
    ab.check = applyModifiers(
      derived([{ label: `${ABILITY_NAMES[a]} modifier`, value: ab.modifier }]),
      manual(`check:${a}`),
    );
    if (armorHampers(a)) ab.disadvantage = true;
  }

  // --- Saving throws: only the FIRST class grants proficiency (multiclassing rule) ---
  const saves = {} as Record<AbilityKey, DerivedSave>;
  for (const a of ABILITY_KEYS) {
    const proficient = fixed.saves.has(a);
    const base = savingThrow({ ability: a, abilityMod: mod(a), proficient, proficiencyBonus: pb });
    const result = applyModifiers(base, [
      ...fromEffects(`save:${a}`, 'save:all'),
      ...manual(`save:${a}`),
      ...manual('save:all'),
    ]);
    saves[a] = { ...result, proficient, ...(armorHampers(a) ? { disadvantage: true } : {}) };
  }

  // --- Skills ---
  const skills: Record<string, DerivedSkill> = {};
  for (const [skill, ability] of Object.entries(SKILL_ABILITY)) {
    const level = levelOf(fixed.skills.get(skill) ?? []);
    const athlete = effects.remarkableAthlete && PHYSICAL.includes(ability) && level === 'none';
    const base = checkBonus({
      ability,
      abilityMod: mod(ability),
      level,
      proficiencyBonus: pb,
      halfProficiency: effects.jackOfAllTrades && !athlete,
      bonuses: athlete ? [{ label: 'Remarkable Athlete', value: Math.ceil(pb / 2) }] : [],
    });
    const result = applyModifiers(base, [
      ...manual(`skill:${skill}`),
      ...manual(`check:${ability}`),
    ]);
    skills[skill] = {
      ...result,
      ability,
      level,
      passive: passiveScore(result.value),
      ...((skill === 'stealth' && armorPenalties.stealthDisadvantage) || armorHampers(ability)
        ? { disadvantage: true }
        : {}),
    };
  }

  // --- Initiative: Dexterity check without proficiency (Jack of All Trades and Remarkable Athlete apply) ---
  const initiativeBase = checkBonus({
    ability: 'dex',
    abilityMod: mod('dex'),
    level: 'none',
    proficiencyBonus: pb,
    halfProficiency: effects.jackOfAllTrades && !effects.remarkableAthlete,
    bonuses: effects.remarkableAthlete
      ? [{ label: 'Remarkable Athlete', value: Math.ceil(pb / 2) }]
      : [],
  });
  const initiative = applyModifiers(initiativeBase, [
    ...manual('initiative'),
    ...manual('check:dex'),
    ...fromEffects('initiative'),
  ]);

  // --- Armor class ---
  const ac = applyModifiers(
    armorClass({
      dexMod: mod('dex'),
      conMod: mod('con'),
      wisMod: mod('wis'),
      armor: body?.armor ? { ...body.armor, name: body.name } : null,
      shield: hasShield,
      unarmored: effects.unarmored,
    }),
    [...fromEffects('ac'), ...manual('ac')],
  );

  // --- Hit points ---
  const hpBonuses: BreakdownEntry[] = effects.hpPerLevel.map((b) => {
    const levels = b.classIndex
      ? classes.filter((c) => c.classIndex === b.classIndex).reduce((sum, c) => sum + c.level, 0)
      : totalLevel;
    return { label: `${b.label} x ${levels}`, value: b.value * levels };
  });
  const maxBase = maxHp({
    classes: classes.map((c) => ({
      hitDie: lookups.classes.get(c.classIndex)?.hitDie ?? 8,
      level: c.level,
      rolls: c.hpRolls,
    })),
    conMod: mod('con'),
    bonuses: hpBonuses,
    override: s.hp.maxOverride,
  });
  // Manual modifiers (add, set, min) apply on top, in the usual order.
  const max = applyModifiers(maxBase, manual('hp_max'));
  const hitDice = hitDicePool(
    classes.map((c) => ({
      hitDie: lookups.classes.get(c.classIndex)?.hitDie ?? 8,
      level: c.level,
    })),
  );

  // --- Weight and speed ---
  const itemWeights = s.inventory.map((i) => ({
    weight:
      i.weightEach ?? (i.itemIndex ? (lookups.equipment.get(i.itemIndex)?.weight ?? null) : null),
    quantity: i.quantity,
  }));
  const carried = carriedWeight(itemWeights, s.coins, s.settings.coinWeight);
  const load = encumbrance({
    strength: abilities.str.score.value,
    weight: carried,
    variant: s.settings.encumbranceVariant,
    size: race?.size,
  });
  const speedBase = derived([
    { label: race ? `${race.name} base speed` : 'Base speed', value: race?.speed ?? 30 },
  ]);
  const strengthNeeded = body?.armor?.strMinimum ?? 0;
  // Dwarves ignore the Strength requirement of heavy armor.
  const armorTooHeavy = strengthNeeded > abilities.str.score.value && s.raceIndex !== 'dwarf';
  const speedEntries: BreakdownEntry[] = [
    ...(armorTooHeavy ? [{ label: `Armor needs Strength ${strengthNeeded}`, value: -10 }] : []),
    ...(load.speedPenalty > 0 ? [{ label: 'Encumbrance', value: -load.speedPenalty }] : []),
  ];
  if (load.speedLimit !== null) {
    // Over carrying capacity: speed drops to the limit instead of the normal penalties.
    speedEntries.length = 0;
    if (speedBase.value > load.speedLimit) {
      speedEntries.push({
        label: `Over carrying capacity (${load.speedLimit} ft)`,
        value: load.speedLimit - speedBase.value,
      });
    }
  }
  const speed = applyModifiers(
    {
      value: speedBase.value + speedEntries.reduce((x, e) => x + e.value, 0),
      breakdown: [...speedBase.breakdown, ...speedEntries],
    },
    [...fromEffects('speed'), ...manual('speed')],
  );

  // --- Attacks: each equipped weapon, plus an unarmed strike ---
  const attackMods = [...fromEffects('attack', 'damage'), ...manual('attack'), ...manual('damage')];
  const equippedWeapons = equipped.filter((e) => e.weapon);
  const attacks: DerivedAttack[] = equippedWeapons.map((e) =>
    weaponAttack({
      name: e.name,
      itemIndex: e.index,
      weapon: e.weapon!,
      abilityMods: mods,
      proficiencyBonus: pb,
      weaponProficiencies: [...fixed.weapons],
      modifiers: attackMods,
      equippedWeaponCount: equippedWeapons.length,
    }),
  );
  attacks.push(unarmedStrike(mod('str'), pb, attackMods));
  for (const a of attacks) if (armorHampers(a.ability)) a.disadvantage = true;

  // --- Spellcasting (one entry per spellcasting class) ---
  const spellcasting: DerivedSpellcasting[] = [];
  for (const c of classes) {
    const info = lookups.classes.get(c.classIndex);
    if (!info?.spellcastingAbility) continue;
    const a = info.spellcastingAbility;
    const dc = applyModifiers(
      derived([
        { label: 'Base', value: 8 },
        { label: 'Proficiency bonus', value: pb },
        { label: `${ABILITY_NAMES[a]} modifier`, value: mod(a) },
      ]),
      manual('spell_dc'),
    );
    const attack = applyModifiers(
      derived([
        { label: 'Proficiency bonus', value: pb },
        { label: `${ABILITY_NAMES[a]} modifier`, value: mod(a) },
      ]),
      manual('spell_attack'),
    );
    spellcasting.push({ classIndex: c.classIndex, ability: a, dc, attack });
  }

  return {
    name: s.name,
    totalLevel,
    proficiencyBonus: derived([{ label: `Level ${totalLevel}`, value: pb }]),
    abilities,
    saves,
    skills,
    initiative,
    passivePerception: skills.perception!.passive,
    armorClass: ac,
    armorPenalties,
    speed,
    hp: { max, current: s.hp.current, temp: s.hp.temp },
    hitDice,
    spellcasting,
    attacks,
    proficiencies: {
      armor: [...fixed.armor],
      weapons: [...fixed.weapons],
      tools: [...fixed.tools],
      languages: [...fixed.languages],
      instruments: [...fixed.instruments],
    },
    features,
    appliedEffects: effects.applied,
    encumbrance: { ...load, carried },
    xp: xpProgress(s.xp),
    warnings,
  };
}
