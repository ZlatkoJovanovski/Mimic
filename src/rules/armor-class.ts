import { derived, type BreakdownEntry, type Derived } from './types';

export interface ArmorInfo {
  name: string;
  category: 'Light' | 'Medium' | 'Heavy' | string;
  base: number;
  /** Whether Dexterity applies at all (false for heavy armor). */
  dexBonus: boolean;
  /** Cap on the Dexterity bonus (2 for medium armor), or null for no cap. */
  maxBonus: number | null;
  /** Wearing it gives disadvantage on Dexterity (Stealth) checks. */
  stealthDisadvantage?: boolean;
}

export type UnarmoredFormula = 'barbarian' | 'monk' | 'draconic';

export interface AcInput {
  dexMod: number;
  conMod: number;
  wisMod: number;
  armor?: ArmorInfo | null;
  shield?: boolean;
  /** Class or feature formulas that may replace the base 10 + Dex while no armor is worn. */
  unarmored?: UnarmoredFormula[];
  /** Labelled bonuses such as Defense (+1 while armored) or a magic item. */
  bonuses?: BreakdownEntry[];
}

export const SHIELD_BONUS = 2;

interface Option {
  label: string;
  entries: BreakdownEntry[];
}

function unarmoredOptions(i: AcInput): Option[] {
  const dex: BreakdownEntry = { label: 'Dexterity modifier', value: i.dexMod };
  const options: Option[] = [{ label: 'Unarmored', entries: [{ label: 'Base', value: 10 }, dex] }];
  for (const f of i.unarmored ?? []) {
    if (f === 'barbarian') {
      options.push({
        label: 'Unarmored Defense (Barbarian)',
        entries: [
          { label: 'Base', value: 10 },
          dex,
          { label: 'Constitution modifier', value: i.conMod },
        ],
      });
    } else if (f === 'monk' && !i.shield) {
      // Monk Unarmored Defense is lost when carrying a shield.
      options.push({
        label: 'Unarmored Defense (Monk)',
        entries: [{ label: 'Base', value: 10 }, dex, { label: 'Wisdom modifier', value: i.wisMod }],
      });
    } else if (f === 'draconic') {
      options.push({
        label: 'Draconic Resilience',
        entries: [{ label: 'Base', value: 13 }, dex],
      });
    }
  }
  return options;
}

/** Armor class with a breakdown. Picks the best unarmored formula when no armor is worn. */
export function armorClass(i: AcInput): Derived {
  const entries: BreakdownEntry[] = [];

  if (i.armor) {
    const a = i.armor;
    const dexContribution = a.dexBonus
      ? a.maxBonus === null
        ? i.dexMod
        : Math.min(i.dexMod, a.maxBonus)
      : 0;
    entries.push({ label: a.name, value: a.base });
    const capped = a.dexBonus && a.maxBonus !== null && i.dexMod > a.maxBonus;
    entries.push({
      label: capped ? `Dexterity modifier (max +${a.maxBonus})` : 'Dexterity modifier',
      value: dexContribution,
    });
  } else {
    const best = unarmoredOptions(i)
      .map((o) => ({ o, total: o.entries.reduce((s, e) => s + e.value, 0) }))
      .sort((a, b) => b.total - a.total)[0]!;
    entries.push(
      ...best.o.entries.map((e) =>
        e.label === 'Base'
          ? { ...e, label: best.o.label === 'Unarmored' ? 'Base (no armor)' : best.o.label }
          : e,
      ),
    );
  }

  if (i.shield) entries.push({ label: 'Shield', value: SHIELD_BONUS });
  entries.push(...(i.bonuses ?? []));
  return derived(entries);
}
