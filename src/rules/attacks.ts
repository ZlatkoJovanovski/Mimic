import type { AbilityKey } from '@/domain/enums';

import { applyModifiers, bonusDiceFor, type BonusDice, type Modifier } from './modifiers';
import { derived, ABILITY_NAMES, type Derived } from './types';

export interface WeaponInfo {
  /** "Simple" or "Martial". */
  category: string;
  melee: boolean;
  damage: { dice: string; type: string } | null;
  twoHandedDamage: { dice: string; type: string } | null;
  range: { normal: number | null; long: number | null };
  /** Weapon property indexes such as "finesse", "two-handed", "versatile", "light", "thrown". */
  properties: string[];
}

export interface DerivedAttack {
  name: string;
  /** Set by the sheet when worn armor without proficiency gives disadvantage on this attack. */
  disadvantage?: boolean;
  itemIndex: string | null;
  ability: AbilityKey;
  proficient: boolean;
  ranged: boolean;
  attackBonus: Derived;
  damageDice: string;
  damageType: string;
  damageBonus: Derived;
  /** Dice added to the attack roll (for example a 1d4 blessing) and to the damage roll. */
  attackBonusDice: BonusDice[];
  damageBonusDice: BonusDice[];
  /** Damage dice when a versatile weapon is held in two hands. */
  versatileDice: string | null;
  /** The damage numbers when a versatile weapon is held in two hands (no Dueling bonus), else null. */
  twoHanded: { damageBonus: Derived; damageBonusDice: BonusDice[] } | null;
  properties: string[];
  /** "5 ft." for melee, "80/320 ft." for ranged and thrown. */
  range: string;
}

/** "longsword" -> "longswords", "crossbow-light" -> "crossbows-light": SRD weapon proficiency slugs. */
const plural = (index: string): string => {
  const [first = '', ...rest] = index.split('-');
  const word = first.endsWith('s') || first.endsWith('x') ? `${first}es` : `${first}s`;
  return [word, ...rest].join('-');
};

/** Proficient via the weapon's category (simple/martial) or by naming the weapon. */
export function isWeaponProficient(
  index: string,
  category: string,
  proficiencies: readonly string[],
): boolean {
  const cat = category.toLowerCase();
  if (proficiencies.includes(`${cat}-weapons`)) return true;
  return proficiencies.includes(index) || proficiencies.includes(plural(index));
}

export interface AttackInput {
  name: string;
  itemIndex: string | null;
  weapon: WeaponInfo;
  abilityMods: Record<AbilityKey, number>;
  proficiencyBonus: number;
  /** Fixed weapon proficiencies of the character (category slugs and specific weapons). */
  weaponProficiencies: readonly string[];
  /** Active `attack` and `damage` modifiers (from effects and manual entries). */
  modifiers: Modifier[];
  /** How many weapons are equipped (Dueling needs exactly one). */
  equippedWeaponCount: number;
}

function rangeText(w: WeaponInfo): string {
  const { normal, long } = w.range;
  if (long) return `${normal ?? 0}/${long} ft.`;
  return normal ? `${normal} ft.` : '5 ft.';
}

/** Attack bonus and damage for one weapon. */
export function weaponAttack(i: AttackInput): DerivedAttack {
  const w = i.weapon;
  const finesse = w.properties.includes('finesse');
  const ability: AbilityKey = !w.melee
    ? 'dex'
    : finesse && i.abilityMods.dex >= i.abilityMods.str
      ? 'dex'
      : 'str';
  const proficient = isWeaponProficient(i.itemIndex ?? '', w.category, i.weaponProficiencies);
  const tags = new Set<string>([w.melee ? 'melee' : 'ranged']);
  if (w.melee && !w.properties.includes('two-handed') && i.equippedWeaponCount === 1)
    tags.add('dueling');
  const applies = (m: Modifier) => !m.appliesTo || tags.has(m.appliesTo);

  const attackBonus = applyModifiers(
    derived([
      { label: `${ABILITY_NAMES[ability]} modifier`, value: i.abilityMods[ability] },
      { label: 'Proficiency', value: proficient ? i.proficiencyBonus : 0 },
    ]),
    i.modifiers.filter((m) => m.target === 'attack' && applies(m)),
  );
  const damageBonus = applyModifiers(
    derived([{ label: `${ABILITY_NAMES[ability]} modifier`, value: i.abilityMods[ability] }]),
    i.modifiers.filter((m) => m.target === 'damage' && applies(m)),
  );

  // Held in two hands the weapon is no longer "one-handed with nothing else", so Dueling stops.
  const versatileDice = w.properties.includes('versatile')
    ? (w.twoHandedDamage?.dice ?? null)
    : null;
  const appliesTwo = (m: Modifier) =>
    (!m.appliesTo || tags.has(m.appliesTo)) && m.appliesTo !== 'dueling';
  const twoHanded = versatileDice
    ? {
        damageBonus: applyModifiers(
          derived([{ label: `${ABILITY_NAMES[ability]} modifier`, value: i.abilityMods[ability] }]),
          i.modifiers.filter((m) => m.target === 'damage' && appliesTwo(m)),
        ),
        damageBonusDice: bonusDiceFor(i.modifiers, 'damage', appliesTwo),
      }
    : null;

  return {
    name: i.name,
    itemIndex: i.itemIndex,
    ability,
    proficient,
    ranged: !w.melee || w.properties.includes('thrown'),
    attackBonus,
    damageDice: w.damage?.dice ?? '1',
    damageType: w.damage?.type ?? 'bludgeoning',
    damageBonus,
    attackBonusDice: bonusDiceFor(i.modifiers, 'attack', applies),
    damageBonusDice: bonusDiceFor(i.modifiers, 'damage', applies),
    versatileDice,
    twoHanded,
    properties: w.properties,
    range: rangeText(w),
  };
}

/** An unarmed strike: 1 bludgeoning damage plus Strength, and everyone is proficient. */
export function unarmedStrike(
  strMod: number,
  proficiencyBonus: number,
  modifiers: Modifier[] = [],
): DerivedAttack {
  return {
    name: 'Unarmed strike',
    itemIndex: null,
    ability: 'str',
    proficient: true,
    ranged: false,
    attackBonus: applyModifiers(
      derived([
        { label: 'Strength modifier', value: strMod },
        { label: 'Proficiency', value: proficiencyBonus },
      ]),
      modifiers.filter((m) => m.target === 'attack' && (!m.appliesTo || m.appliesTo === 'melee')),
    ),
    damageDice: '1',
    damageType: 'bludgeoning',
    damageBonus: derived([{ label: 'Strength modifier', value: strMod }]),
    attackBonusDice: bonusDiceFor(
      modifiers,
      'attack',
      (m) => !m.appliesTo || m.appliesTo === 'melee',
    ),
    damageBonusDice: bonusDiceFor(
      modifiers,
      'damage',
      (m) => !m.appliesTo || m.appliesTo === 'melee',
    ),
    versatileDice: null,
    twoHanded: null,
    properties: [],
    range: '5 ft.',
  };
}
