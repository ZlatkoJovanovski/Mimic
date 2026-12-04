/** @jest-environment node */
import { getEquipment } from '@/db/srd/repos/equipment';
import { getMagicItem } from '@/db/srd/repos/magic-items';
import { getSpell } from '@/db/srd/repos/spells';
import { getMonster } from '@/db/srd/repos/monsters';
import { createTestSrdDb } from '@/test/srd-db';

import {
  abilityLine,
  buildStatBlock,
  crLabel,
  describeArmor,
  describeWeapon,
  equipmentBrief,
  excerpt,
  magicItemBrief,
  propertyHelp,
  spellBrief,
  formatCp,
  formatModifier,
  ordinal,
  propertyLabels,
  spellSubtitle,
} from './format';

const { db, close } = createTestSrdDb();
afterAll(close);

describe('small formatters', () => {
  it('ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '101st',
    ]);
  });

  it('spell subtitles', () => {
    expect(spellSubtitle({ level: 3, school: 'evocation' })).toBe('3rd-level evocation');
    expect(spellSubtitle({ level: 0, school: 'evocation' })).toBe('Evocation cantrip');
    expect(spellSubtitle({ level: 1, school: null })).toBe('1st-level');
  });

  it('coin and modifier formatting', () => {
    expect(formatCp(1500)).toBe('15 gp');
    expect(formatCp(50)).toBe('5 sp');
    expect(formatCp(5)).toBe('5 cp');
    expect(formatCp(150)).toBe('15 sp');
    expect(formatCp(2000)).toBe('2 pp');
    expect(formatCp(null)).toBe('');
    expect(formatModifier(3)).toBe('+3');
    expect(formatModifier(0)).toBe('+0');
    expect(formatModifier(-1)).toBe('−1');
  });

  it('challenge ratings', () => {
    expect([0.125, 0.25, 0.5, 1, 10].map(crLabel)).toEqual(['1/8', '1/4', '1/2', '1', '10']);
  });

  it('ability modifiers use the rules function', () => {
    const line = abilityLine({ str: 8, dex: 14, con: 10, int: 20, wis: 1, cha: 11 });
    expect(line.map((l) => l.modifier)).toEqual(['−1', '+2', '+0', '+5', '−5', '+0']);
    expect(abilityLine(null)).toHaveLength(6);
  });
});

describe('monster stat blocks', () => {
  it('builds the SRD goblin', () => {
    const goblin = getMonster(db, 'goblin')!;
    const sb = buildStatBlock(goblin.data);
    expect(sb.properties.find((p) => p.label === 'Skills')?.value).toContain('Stealth +6');
    expect(sb.properties.find((p) => p.label === 'Languages')?.value).toContain('Goblin');
    expect(sb.sections.map((s) => s.title)).toEqual(expect.arrayContaining(['Traits', 'Actions']));
    expect(sb.sections.find((s) => s.title === 'Actions')?.entries.map((e) => e.name)).toContain(
      'Scimitar',
    );
    expect(abilityLine(goblin.stats).find((a) => a.key === 'dex')?.modifier).toBe('+2');
  });

  it('builds a legendary SRD monster with its sections', () => {
    const dragon = getMonster(db, 'adult-red-dragon')!;
    const sb = buildStatBlock(dragon.data);
    expect(sb.sections.map((s) => s.title)).toContain('Legendary actions');
    expect(sb.properties.find((p) => p.label === 'Damage immunities')?.value).toContain('fire');
  });

  it('builds an Open5e creature with grouped action types', () => {
    const m = getMonster(db, 'tob-2023:abominable-beauty')!;
    const sb = buildStatBlock(m.data);
    expect(sb.sections.some((s) => s.title === 'Actions')).toBe(true);
    expect(sb.properties.find((p) => p.label === 'Languages')?.value).toContain('Common');
    expect(sb.properties.find((p) => p.label === 'Senses')?.value).toContain('Passive Perception');
  });

  it('tolerates invalid data', () => {
    expect(buildStatBlock('not json')).toEqual({ properties: [], sections: [] });
    expect(buildStatBlock('[]')).toEqual({ properties: [], sections: [] });
  });
});

describe('equipment text', () => {
  it('describes weapons and armor', () => {
    expect(describeWeapon(getEquipment(db, 'longsword')!.weapon)).toBe(
      'Martial melee weapon: 1d8 slashing, versatile 1d10',
    );
    expect(describeWeapon(getEquipment(db, 'longbow')!.weapon)).toContain('range 150/600');
    expect(describeArmor(getEquipment(db, 'chain-mail')!.armor)).toBe(
      'Heavy armor: AC 16, Str 13 required, disadvantage on Stealth',
    );
    expect(describeArmor(getEquipment(db, 'half-plate-armor')!.armor)).toContain('+ Dex (max 2)');
    expect(describeWeapon(null)).toBe('');
    expect(propertyLabels(['two-handed', 'heavy'])).toBe('Two handed, Heavy');
  });
});

describe('equipment brief', () => {
  const brief = (index: string) => equipmentBrief(getEquipment(db, index)!);

  it('gives a weapon its damage die and how it is held', () => {
    expect(brief('longsword')).toBe('1d8 slashing · versatile (1d10 two-handed)');
    expect(brief('dagger')).toContain('1d4 piercing · one-handed');
    expect(brief('dagger')).toContain('finesse');
    expect(brief('greatsword')).toBe('2d6 slashing · two-handed · heavy');
    expect(brief('longbow')).toContain('range 150/600');
  });

  it('gives armor its AC', () => {
    expect(brief('chain-mail')).toBe('AC 16 · Heavy · Stealth disadvantage');
    expect(brief('half-plate-armor')).toContain('AC 15 + Dex (max 2)');
  });

  it('has nothing to say about plain gear', () => {
    expect(brief('backpack')).toBe('');
  });
});

describe('spell and magic item briefs', () => {
  it('says what a spell does and how it is cast', () => {
    const fireball = spellBrief(getSpell(db, 'fireball')!);
    expect(fireball.effect).toBe('8d6 fire damage · DEX save, half on success');
    expect(fireball.casting).toContain('150 feet');
    expect(fireball.casting).toContain('V, S, M');
    const guidance = spellBrief(getSpell(db, 'guidance')!);
    expect(guidance.effect).toBe('');
    expect(guidance.casting).toContain('(concentration)');
    expect(spellBrief(getSpell(db, 'sacred-flame')!).effect).toBe(
      '1d8 radiant damage · DEX save, none on success',
    );
  });

  it('gives magic items their rarity, attunement and a short description', () => {
    const cloak = getMagicItem(db, 'cloak-of-protection')!;
    expect(magicItemBrief(cloak)).toMatch(/Uncommon · requires attunement/);
    expect(excerpt(cloak.desc, 80).length).toBeLessThanOrEqual(81);
    expect(magicItemBrief({ rarity: null, requiresAttunement: 0 })).toBe('no attunement');
  });

  it('cuts descriptions at a sentence and removes formatting', () => {
    expect(excerpt('**Bold** start. Second sentence is here. Third one.', 40)).toBe(
      'Bold start. Second sentence is here.',
    );
    expect(excerpt('', 30)).toBe('');
    expect(excerpt('short', 30)).toBe('short');
    expect(excerpt('one two three four five six seven', 15)).toBe('one two three…');
  });

  it('explains weapon properties', () => {
    expect(propertyHelp(['finesse', 'light', 'nonsense'])).toHaveLength(2);
    expect(propertyHelp(null)).toEqual([]);
  });
});
