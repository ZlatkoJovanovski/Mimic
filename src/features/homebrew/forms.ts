/**
 * Form state for the homebrew editor. Forms hold text (what the user typed) and convert to and from
 * the validated data shapes in src/domain/homebrew.ts, which does the real checking.
 */
import type { HomebrewEntry } from '@/db/user/repos/homebrew';
import type { HomebrewInput, HomebrewKind } from '@/domain/homebrew';

export interface ModifierForm {
  target: string;
  value: string;
  label: string;
}

export interface ItemForm {
  kind: 'item';
  name: string;
  desc: string;
  category: string;
  weight: string;
  costGp: string;
  armorOn: boolean;
  armorCategory: 'Light' | 'Medium' | 'Heavy' | 'Shield';
  armorBase: string;
  armorDex: boolean;
  armorMax: string;
  armorStr: string;
  armorStealth: boolean;
  weaponOn: boolean;
  weaponCategory: 'Simple' | 'Martial';
  melee: boolean;
  damageDice: string;
  damageType: string;
  twoHandedDice: string;
  properties: string;
  magicOn: boolean;
  rarity: string;
  attune: boolean;
  modifiers: ModifierForm[];
}

export interface SpellForm {
  kind: 'spell';
  name: string;
  level: string;
  school: string;
  castingTime: string;
  range: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  components: string[];
  material: string;
  desc: string;
  higherLevel: string;
  damageDice: string;
  damageType: string;
  classes: string;
}

export interface FeatureForm {
  kind: 'feature';
  name: string;
  desc: string;
  modifiers: ModifierForm[];
  resourceOn: boolean;
  resourceName: string;
  resourceMax: string;
  resourceReset: 'short' | 'long';
}

export interface MonsterForm {
  kind: 'monster';
  name: string;
  desc: string;
  size: string;
  type: string;
  alignment: string;
  cr: string;
  ac: string;
  hp: string;
  hpDice: string;
  speed: string;
  str: string;
  dex: string;
  con: string;
  int: string;
  wis: string;
  cha: string;
  actions: { name: string; desc: string }[];
}

export interface ConditionForm {
  kind: 'condition';
  name: string;
  desc: string;
}

export type HomebrewForm = ItemForm | SpellForm | FeatureForm | MonsterForm | ConditionForm;

export function emptyForm(kind: HomebrewKind): HomebrewForm {
  switch (kind) {
    case 'item':
      return {
        kind,
        name: '',
        desc: '',
        category: 'adventuring-gear',
        weight: '',
        costGp: '',
        armorOn: false,
        armorCategory: 'Light',
        armorBase: '11',
        armorDex: true,
        armorMax: '',
        armorStr: '',
        armorStealth: false,
        weaponOn: false,
        weaponCategory: 'Simple',
        melee: true,
        damageDice: '1d6',
        damageType: 'slashing',
        twoHandedDice: '',
        properties: '',
        magicOn: false,
        rarity: 'uncommon',
        attune: false,
        modifiers: [],
      };
    case 'spell':
      return {
        kind,
        name: '',
        level: '1',
        school: '',
        castingTime: '1 action',
        range: 'Self',
        duration: 'Instantaneous',
        concentration: false,
        ritual: false,
        components: ['V', 'S'],
        material: '',
        desc: '',
        higherLevel: '',
        damageDice: '',
        damageType: '',
        classes: '',
      };
    case 'feature':
      return {
        kind,
        name: '',
        desc: '',
        modifiers: [],
        resourceOn: false,
        resourceName: '',
        resourceMax: '1',
        resourceReset: 'long',
      };
    case 'monster':
      return {
        kind,
        name: '',
        desc: '',
        size: 'Medium',
        type: 'humanoid',
        alignment: 'unaligned',
        cr: '0',
        ac: '10',
        hp: '10',
        hpDice: '',
        speed: '30 ft.',
        str: '10',
        dex: '10',
        con: '10',
        int: '10',
        wis: '10',
        cha: '10',
        actions: [],
      };
    case 'condition':
      return { kind, name: '', desc: '' };
  }
}

const num = (s: string): number | undefined => (s.trim() === '' ? undefined : Number(s));
const numOrNull = (s: string): number | null => (s.trim() === '' ? null : Number(s));
const list = (s: string): string[] =>
  s
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
const orNull = (s: string): string | null => (s.trim() === '' ? null : s.trim());

const modifiersToInput = (mods: ModifierForm[]) =>
  mods
    .filter((m) => m.target.trim() !== '' || m.value.trim() !== '')
    .map((m) => ({
      target: m.target.trim(),
      op: 'add' as const,
      value: Number(m.value),
      label: m.label.trim(),
    }));

/** The data to validate and save for a form. Nothing is checked here beyond turning text into numbers. */
export function formToInput(f: HomebrewForm): HomebrewInput {
  switch (f.kind) {
    case 'item':
      return {
        kind: 'item',
        name: f.name,
        data: {
          desc: f.desc,
          category: f.category,
          weight: numOrNull(f.weight),
          costCp: f.costGp.trim() === '' ? null : Math.round(Number(f.costGp) * 100),
          armor: f.armorOn
            ? {
                category: f.armorCategory,
                base: Number(f.armorBase),
                dexBonus: f.armorCategory === 'Shield' ? false : f.armorDex,
                maxBonus: numOrNull(f.armorMax),
                strMinimum: num(f.armorStr) ?? 0,
                stealthDisadvantage: f.armorStealth,
              }
            : null,
          weapon: f.weaponOn
            ? {
                category: f.weaponCategory,
                melee: f.melee,
                damage: { dice: f.damageDice, type: f.damageType },
                twoHandedDamage: f.twoHandedDice.trim()
                  ? { dice: f.twoHandedDice, type: f.damageType }
                  : null,
                properties: list(f.properties).map((p) => p.toLowerCase()),
              }
            : null,
          magic: f.magicOn ? { rarity: f.rarity, requiresAttunement: f.attune } : null,
          modifiers: modifiersToInput(f.modifiers),
        },
      } as HomebrewInput;
    case 'spell':
      return {
        kind: 'spell',
        name: f.name,
        data: {
          level: Number(f.level),
          school: f.school,
          castingTime: f.castingTime,
          range: f.range,
          duration: f.duration,
          concentration: f.concentration,
          ritual: f.ritual,
          components: (['V', 'S', 'M'] as const).filter((c) => f.components.includes(c)),
          material: orNull(f.material),
          desc: f.desc,
          higherLevel: orNull(f.higherLevel),
          damage: f.damageDice.trim() ? { dice: f.damageDice, type: f.damageType } : null,
          classIndexes: list(f.classes).map((c) => c.toLowerCase()),
        },
      } as HomebrewInput;
    case 'feature':
      return {
        kind: 'feature',
        name: f.name,
        data: {
          desc: f.desc,
          modifiers: modifiersToInput(f.modifiers),
          resource: f.resourceOn
            ? { name: f.resourceName, max: Number(f.resourceMax), resetOn: f.resourceReset }
            : null,
        },
      } as HomebrewInput;
    case 'monster':
      return {
        kind: 'monster',
        name: f.name,
        data: {
          desc: f.desc,
          size: f.size,
          type: f.type,
          alignment: f.alignment,
          cr: Number(f.cr),
          ac: Number(f.ac),
          hp: Number(f.hp),
          hpDice: orNull(f.hpDice),
          speed: { walk: f.speed.trim() || '30 ft.' },
          stats: {
            str: Number(f.str),
            dex: Number(f.dex),
            con: Number(f.con),
            int: Number(f.int),
            wis: Number(f.wis),
            cha: Number(f.cha),
          },
          actions: f.actions.filter((a) => a.name.trim() !== ''),
        },
      } as HomebrewInput;
    case 'condition':
      return { kind: 'condition', name: f.name, data: { desc: f.desc } };
  }
}

const str = (n: number | null | undefined): string =>
  n === null || n === undefined ? '' : String(n);
const modsToForm = (mods: { target: string; value: number; label: string }[]): ModifierForm[] =>
  mods.map((m) => ({ target: m.target, value: String(m.value), label: m.label }));

/** Fill a form from a saved entry. */
export function formFromEntry(e: HomebrewEntry): HomebrewForm {
  switch (e.kind) {
    case 'item': {
      const d = e.data;
      const base = emptyForm('item') as ItemForm;
      return {
        ...base,
        name: e.name,
        desc: d.desc,
        category: d.category,
        weight: str(d.weight),
        costGp: d.costCp === null ? '' : String(d.costCp / 100),
        armorOn: d.armor !== null,
        armorCategory: d.armor?.category ?? base.armorCategory,
        armorBase: d.armor ? String(d.armor.base) : base.armorBase,
        armorDex: d.armor?.dexBonus ?? true,
        armorMax: str(d.armor?.maxBonus),
        armorStr: d.armor && d.armor.strMinimum > 0 ? String(d.armor.strMinimum) : '',
        armorStealth: d.armor?.stealthDisadvantage ?? false,
        weaponOn: d.weapon !== null,
        weaponCategory: d.weapon?.category ?? base.weaponCategory,
        melee: d.weapon?.melee ?? true,
        damageDice: d.weapon?.damage.dice ?? base.damageDice,
        damageType: d.weapon?.damage.type ?? base.damageType,
        twoHandedDice: d.weapon?.twoHandedDamage?.dice ?? '',
        properties: d.weapon?.properties.join(', ') ?? '',
        magicOn: d.magic !== null,
        rarity: d.magic?.rarity ?? base.rarity,
        attune: d.magic?.requiresAttunement ?? false,
        modifiers: modsToForm(d.modifiers),
      };
    }
    case 'spell': {
      const d = e.data;
      return {
        kind: 'spell',
        name: e.name,
        level: String(d.level),
        school: d.school,
        castingTime: d.castingTime,
        range: d.range,
        duration: d.duration,
        concentration: d.concentration,
        ritual: d.ritual,
        components: [...d.components],
        material: d.material ?? '',
        desc: d.desc,
        higherLevel: d.higherLevel ?? '',
        damageDice: d.damage?.dice ?? '',
        damageType: d.damage?.type ?? '',
        classes: d.classIndexes.join(', '),
      };
    }
    case 'feature': {
      const d = e.data;
      return {
        kind: 'feature',
        name: e.name,
        desc: d.desc,
        modifiers: modsToForm(d.modifiers),
        resourceOn: d.resource !== null,
        resourceName: d.resource?.name ?? '',
        resourceMax: d.resource ? String(d.resource.max) : '1',
        resourceReset: d.resource?.resetOn ?? 'long',
      };
    }
    case 'monster': {
      const d = e.data;
      return {
        kind: 'monster',
        name: e.name,
        desc: d.desc,
        size: d.size,
        type: d.type,
        alignment: d.alignment,
        cr: String(d.cr),
        ac: String(d.ac),
        hp: String(d.hp),
        hpDice: d.hpDice ?? '',
        speed: d.speed.walk ?? Object.values(d.speed)[0] ?? '30 ft.',
        str: String(d.stats.str),
        dex: String(d.stats.dex),
        con: String(d.stats.con),
        int: String(d.stats.int),
        wis: String(d.stats.wis),
        cha: String(d.stats.cha),
        actions: d.actions.map((a) => ({ name: a.name, desc: a.desc })),
      };
    }
    case 'condition':
      return { kind: 'condition', name: e.name, desc: e.data.desc };
  }
}
