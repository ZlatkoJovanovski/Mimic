/** Pure formatting for compendium detail screens. */
import { arr, isRec, num, numOrNull, rec, str, type Rec } from '@/data/srd-normalize/util';
import { abilityModifier } from '@/rules/abilities';

export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** "3rd-level evocation" or "Evocation cantrip". */
export function spellSubtitle(spell: { level: number; school: string | null }): string {
  const school = spell.school ? cap(spell.school) : '';
  if (spell.level === 0) return `${school} cantrip`.trim();
  return `${ordinal(spell.level)}-level ${school.toLowerCase()}`.trim();
}

/** Copper pieces as the largest exact coin: 1500 -> "15 gp", 50 -> "5 sp", 5 -> "5 cp". */
export function formatCp(cp: number | null | undefined): string {
  if (cp === null || cp === undefined) return '';
  for (const [unit, size] of [
    ['pp', 1000],
    ['gp', 100],
    ['sp', 10],
  ] as const) {
    if (cp >= size && cp % size === 0) return `${cp / size} ${unit}`;
  }
  return `${cp} cp`;
}

/** +3 / -1 / +0 */
export const formatModifier = (n: number): string => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

export function crLabel(cr: number): string {
  if (cr === 0.125) return '1/8';
  if (cr === 0.25) return '1/4';
  if (cr === 0.5) return '1/2';
  return String(cr);
}

export const ABILITY_ORDER = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;

export function abilityLine(stats: Record<string, number> | null) {
  return ABILITY_ORDER.map((k) => {
    const score = stats?.[k] ?? 10;
    return { key: k, score, modifier: formatModifier(abilityModifier(score)) };
  });
}

// --- Monster stat block ---------------------------------------------------------------------

export interface StatEntry {
  name: string;
  desc: string;
}
export interface StatSection {
  title: string;
  entries: StatEntry[];
}
export interface StatBlock {
  properties: { label: string; value: string }[];
  sections: StatSection[];
}

const entries = (v: unknown): StatEntry[] =>
  arr(v)
    .map((e) => ({ name: str(rec(e).name), desc: str(rec(e).desc) }))
    .filter((e) => e.name !== '' || e.desc !== '');

const join = (v: unknown): string =>
  arr(v)
    .map((x) => (typeof x === 'string' ? x : str(rec(x).name)))
    .filter(Boolean)
    .join(', ');

function addProp(props: StatBlock['properties'], label: string, value: string) {
  if (value.trim() !== '') props.push({ label, value });
}

const ACTION_TITLES: Record<string, string> = {
  ACTION: 'Actions',
  BONUS_ACTION: 'Bonus actions',
  REACTION: 'Reactions',
  LEGENDARY_ACTION: 'Legendary actions',
  MYTHIC_ACTION: 'Mythic actions',
  LAIR_ACTION: 'Lair actions',
};

/** Properties and text sections from a monster's raw `data`, for both SRD and Open5e shapes. */
export function buildStatBlock(rawData: string): StatBlock {
  let data: Rec = {};
  try {
    const parsed: unknown = JSON.parse(rawData);
    if (isRec(parsed)) data = parsed;
  } catch {
    return { properties: [], sections: [] };
  }

  const properties: StatBlock['properties'] = [];
  const sections: StatSection[] = [];
  const isSrd = 'special_abilities' in data || 'armor_class' in data;

  if (isSrd) {
    addProp(properties, 'Alignment', str(data.alignment));
    const ac = rec(arr(data.armor_class)[0]);
    addProp(properties, 'Armor', str(ac.type));
    const profs = arr(data.proficiencies).map((p) => ({
      name: str(rec(rec(p).proficiency).name),
      value: num(rec(p).value),
    }));
    addProp(
      properties,
      'Saving throws',
      profs
        .filter((p) => p.name.startsWith('Saving Throw:'))
        .map((p) => `${p.name.replace('Saving Throw: ', '')} ${formatModifier(p.value)}`)
        .join(', '),
    );
    addProp(
      properties,
      'Skills',
      profs
        .filter((p) => p.name.startsWith('Skill:'))
        .map((p) => `${p.name.replace('Skill: ', '')} ${formatModifier(p.value)}`)
        .join(', '),
    );
    addProp(properties, 'Damage vulnerabilities', join(data.damage_vulnerabilities));
    addProp(properties, 'Damage resistances', join(data.damage_resistances));
    addProp(properties, 'Damage immunities', join(data.damage_immunities));
    addProp(properties, 'Condition immunities', join(data.condition_immunities));
    const senses = rec(data.senses);
    addProp(
      properties,
      'Senses',
      Object.entries(senses)
        .map(([k, v]) => `${k.replace(/_/g, ' ')} ${String(v)}`)
        .join(', '),
    );
    addProp(properties, 'Languages', str(data.languages));

    const traits = entries(data.special_abilities);
    if (traits.length) sections.push({ title: 'Traits', entries: traits });
    const actions = entries(data.actions);
    if (actions.length) sections.push({ title: 'Actions', entries: actions });
    const reactions = entries(data.reactions);
    if (reactions.length) sections.push({ title: 'Reactions', entries: reactions });
    const legendary = entries(data.legendary_actions);
    if (legendary.length) sections.push({ title: 'Legendary actions', entries: legendary });
  } else {
    addProp(properties, 'Alignment', str(data.alignment));
    addProp(properties, 'Armor', str(data.armor_detail));
    const saves = (
      ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'] as const
    )
      .map((a) => [a, numOrNull(data[`saving_throw_${a}`])] as const)
      .filter((p): p is readonly [(typeof p)[0], number] => p[1] !== null)
      .map(([a, v]) => `${cap(a.slice(0, 3))} ${formatModifier(v)}`);
    addProp(properties, 'Saving throws', saves.join(', '));
    const skills = Object.entries(data)
      .filter(([k, v]) => k.startsWith('skill_bonus_') && typeof v === 'number')
      .map(
        ([k, v]) =>
          `${cap(k.replace('skill_bonus_', '').replace(/_/g, ' '))} ${formatModifier(v as number)}`,
      );
    addProp(properties, 'Skills', skills.join(', '));
    addProp(properties, 'Damage vulnerabilities', str(data.damage_vulnerabilities_display));
    addProp(properties, 'Damage resistances', str(data.damage_resistances_display));
    addProp(properties, 'Damage immunities', str(data.damage_immunities_display));
    addProp(properties, 'Condition immunities', str(data.condition_immunities_display));
    const senses = [
      ['Darkvision', data.darkvision_range],
      ['Blindsight', data.blindsight_range],
      ['Tremorsense', data.tremorsense_range],
      ['Truesight', data.truesight_range],
    ]
      .filter(([, v]) => typeof v === 'number' && (v as number) > 0)
      .map(([l, v]) => `${String(l)} ${String(v)} ft.`);
    const pp = numOrNull(data.passive_perception);
    if (pp !== null) senses.push(`Passive Perception ${pp}`);
    addProp(properties, 'Senses', senses.join(', '));
    addProp(properties, 'Languages', str(data.languages_desc));

    const traits = entries(data.traits);
    if (traits.length) sections.push({ title: 'Traits', entries: traits });
    const byType = new Map<string, StatEntry[]>();
    for (const a of arr(data.actions)) {
      const type = str(rec(a).action_type, 'ACTION');
      const cost = numOrNull(rec(a).legendary_action_cost);
      const name = str(rec(a).name) + (cost && cost > 1 ? ` (costs ${cost} actions)` : '');
      byType.set(type, [...(byType.get(type) ?? []), { name, desc: str(rec(a).desc) }]);
    }
    for (const [type, list] of byType)
      sections.push({
        title: ACTION_TITLES[type] ?? cap(type.toLowerCase().replace(/_/g, ' ')),
        entries: list,
      });
  }
  return { properties, sections };
}

// --- Equipment -------------------------------------------------------------------------------

export function describeWeapon(weapon: unknown): string {
  const w = rec(weapon);
  if (Object.keys(w).length === 0) return '';
  const d = rec(w.damage);
  const dmg = str(d.dice) ? `${str(d.dice)} ${str(d.type)}` : '';
  const two = rec(w.twoHandedDamage);
  const versatile = str(two.dice) ? `, versatile ${str(two.dice)}` : '';
  const range = rec(w.range);
  const r = numOrNull(range.long) ? `, range ${num(range.normal)}/${num(range.long)}` : '';
  return `${str(w.category)} ${w.melee === true ? 'melee' : 'ranged'} weapon: ${dmg}${versatile}${r}`.trim();
}

export function describeArmor(armor: unknown): string {
  const a = rec(armor);
  if (Object.keys(a).length === 0) return '';
  const base = num(a.base);
  const dex =
    a.dexBonus === true
      ? numOrNull(a.maxBonus) !== null
        ? ` + Dex (max ${num(a.maxBonus)})`
        : ' + Dex'
      : '';
  const str_ = num(a.strMinimum) > 0 ? `, Str ${num(a.strMinimum)} required` : '';
  const stealth = a.stealthDisadvantage === true ? ', disadvantage on Stealth' : '';
  return `${str(a.category)} armor: AC ${base}${dex}${str_}${stealth}`;
}

/** A short line for lists: a weapon's damage die and handedness, or an armor's AC. */
export function equipmentBrief(e: {
  weapon?: unknown;
  armor?: unknown;
  properties?: string[] | null;
}): string {
  const props = e.properties ?? [];
  const w = rec(e.weapon);
  if (Object.keys(w).length > 0) {
    const d = rec(w.damage);
    const dmg = str(d.dice) ? `${str(d.dice)} ${str(d.type)}` : '';
    const two = rec(w.twoHandedDamage);
    const hands = str(two.dice)
      ? `versatile (${str(two.dice)} two-handed)`
      : props.includes('two-handed')
        ? 'two-handed'
        : 'one-handed';
    const traits = ['finesse', 'light', 'heavy', 'reach', 'thrown', 'ammunition', 'loading']
      .filter((p) => props.includes(p))
      .join(', ');
    const range = rec(w.range);
    const r = numOrNull(range.long) ? `range ${num(range.normal)}/${num(range.long)}` : '';
    return [dmg, hands, traits, r].filter(Boolean).join(' · ');
  }
  const a = rec(e.armor);
  if (Object.keys(a).length > 0) {
    const dex =
      a.dexBonus === true
        ? numOrNull(a.maxBonus) !== null
          ? ` + Dex (max ${num(a.maxBonus)})`
          : ' + Dex'
        : '';
    const stealth = a.stealthDisadvantage === true ? 'Stealth disadvantage' : '';
    return [`AC ${num(a.base)}${dex}`, str(a.category), stealth].filter(Boolean).join(' · ');
  }
  return '';
}

/** Plain text start of a (markdown) description: formatting removed, cut at a sentence end. */
export function excerpt(text: string | null | undefined, max = 150): string {
  const plain = (text ?? '')
    .replace(/\|[^\n]*\|/g, ' ') // table rows
    .replace(/[#*_>`]/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (stop > max * 0.5) return cut.slice(0, stop + 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…';
}

/** What each weapon property means in play, in a sentence. */
export const PROPERTY_HELP: Record<string, string> = {
  finesse: 'Finesse: use Strength or Dexterity for the attack and damage.',
  light: 'Light: good for fighting with two weapons.',
  heavy: 'Heavy: Small creatures have disadvantage on attacks with it.',
  reach: 'Reach: attacks from 10 feet away instead of 5.',
  thrown: 'Thrown: can be thrown for a ranged attack, using the same ability.',
  versatile: 'Versatile: one-handed damage, or the larger die in two hands.',
  loading:
    'Loading: one shot per action, bonus action or reaction, whatever your attacks per turn.',
  ammunition: 'Ammunition: needs ammunition, and drawing it is part of the attack.',
  'two-handed': 'Two-handed: needs both hands to attack with it.',
  special: 'Special: has its own rule, see its description.',
};

/** Explanations of the properties a weapon has, one line each. */
export const propertyHelp = (properties: string[] | null | undefined): string[] =>
  (properties ?? []).map((p) => PROPERTY_HELP[p]).filter((x): x is string => !!x);

/** Facts that help decide whether to take a spell: effect first, then the casting. */
export function spellBrief(s: {
  castingTime?: string | null;
  range?: string | null;
  duration?: string | null;
  concentration?: number | null;
  ritual?: number | null;
  components?: string[] | null;
  damage?: unknown;
  dc?: unknown;
}): { effect: string; casting: string } {
  const d = rec(arr(s.damage)[0]);
  const table = rec(d.damage_at_slot_level ?? d.damage_at_character_level);
  const first = Object.values(table).find((v) => typeof v === 'string') as string | undefined;
  const type = str(rec(d.damage_type).name).toLowerCase();
  const dc = rec(s.dc);
  const save = str(rec(dc.dc_type).name)
    ? `${str(rec(dc.dc_type).name)} save${
        str(dc.dc_success) === 'half'
          ? ', half on success'
          : str(dc.dc_success) === 'none'
            ? ', none on success'
            : ''
      }`
    : '';
  const effect = [first ? `${first} ${type}`.trim() + ' damage' : '', save]
    .filter(Boolean)
    .join(' · ');
  const casting = [
    s.castingTime,
    s.range,
    s.duration ? (s.concentration ? `${s.duration} (concentration)` : s.duration) : '',
    (s.components ?? []).join(', '),
    s.ritual ? 'ritual' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return { effect, casting };
}

/** A magic item's rarity and attunement on one line. */
export function magicItemBrief(m: {
  rarity?: string | null;
  requiresAttunement?: number | null;
}): string {
  const rarity = m.rarity ? cap(m.rarity.replace(/-/g, ' ')) : '';
  return [rarity, m.requiresAttunement ? 'requires attunement' : 'no attunement']
    .filter(Boolean)
    .join(' · ');
}

export const propertyLabels = (indexes: string[] | null | undefined): string =>
  (indexes ?? []).map((i) => cap(i.replace(/-/g, ' '))).join(', ');
