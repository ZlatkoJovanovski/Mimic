/** @jest-environment node */
import { createTestSrdDb } from '@/test/srd-db';

import { loadLookups } from '../lookups';
import {
  getClass,
  getClassLevel,
  getClassLevels,
  getSubclassLevels,
  listClasses,
  listSubclasses,
} from './classes';
import { listConditions } from './conditions';
import {
  getEquipment,
  getManyEquipment,
  listEquipment,
  listEquipmentCategories,
} from './equipment';
import { listFeatures } from './features';
import { listMagicItems } from './magic-items';
import { getMonster, listMonsters } from './monsters';
import { getBackground, getRace, listRaces, listSubraces, getTraits } from './races';
import { getRuleSection } from './rules';
import { getSpell, getSpells, listSpells } from './spells';

const { db, close } = createTestSrdDb();
afterAll(close);

describe('spells', () => {
  it('gets one spell, with or without the srd: prefix', () => {
    expect(getSpell(db, 'fireball')?.name).toBe('Fireball');
    expect(getSpell(db, 'srd:fireball')?.level).toBe(3);
    expect(getSpell(db, 'nope')).toBeUndefined();
  });

  it('getSpells keeps request order and skips unknown', () => {
    const rows = getSpells(db, ['fireball', 'unknown', 'magic-missile']);
    expect(rows.map((r) => r.index)).toEqual(['fireball', 'magic-missile']);
    expect(getSpells(db, [])).toEqual([]);
  });

  it('filters by class and level', () => {
    const l1 = listSpells(db, { classIndex: 'wizard', level: 1, source: 'srd-5.1' });
    expect(l1.map((s) => s.index)).toContain('magic-missile');
    expect(l1.every((s) => s.level === 1 && s.classIndexes.includes('wizard'))).toBe(true);
    const cantrips = listSpells(db, { classIndex: 'cleric', level: 0, source: 'srd-5.1' });
    expect(cantrips.length).toBeGreaterThan(2);
  });

  it('filters by level range, school, concentration and ritual', () => {
    const range = listSpells(db, { minLevel: 2, maxLevel: 3, source: 'srd-5.1' });
    expect(range.every((s) => s.level >= 2 && s.level <= 3)).toBe(true);
    const evo = listSpells(db, { school: 'evocation', source: 'srd-5.1' });
    expect(evo.length).toBeGreaterThan(10);
    const conc = listSpells(db, { concentration: true, source: 'srd-5.1' });
    expect(conc.every((s) => s.concentration === 1)).toBe(true);
    expect(conc.map((s) => s.index)).toContain('bless');
    const rit = listSpells(db, { ritual: true, source: 'srd-5.1' });
    expect(rit.map((s) => s.index)).toContain('detect-magic');
    expect(rit.every((s) => s.ritual === 1)).toBe(true);
  });

  it('orders by level then name and supports paging and name search', () => {
    const all = listSpells(db, { source: 'srd-5.1' });
    expect(all[0]?.level).toBe(0);
    expect(all.map((s) => s.level)).toEqual([...all.map((s) => s.level)].sort((a, b) => a - b));
    const page = listSpells(db, { source: 'srd-5.1' }, { limit: 5, offset: 5 });
    expect(page.map((s) => s.index)).toEqual(all.slice(5, 10).map((s) => s.index));
    expect(listSpells(db, { query: 'fire', source: 'srd-5.1' }).map((s) => s.index)).toContain(
      'fireball',
    );
  });

  it('treats % and _ in search text literally', () => {
    expect(listSpells(db, { query: '%' })).toEqual([]);
    expect(listSpells(db, { query: 'fire_ball' })).toEqual([]);
  });

  it('includes Open5e spells under their own source', () => {
    const extra = listSpells(db, { source: 'deepm' });
    expect(extra.length).toBeGreaterThan(100);
    expect(extra[0]?.index.startsWith('deepm:')).toBe(true);
  });
});

describe('classes', () => {
  it('lists all 12 classes with their subclasses', () => {
    expect(listClasses(db)).toHaveLength(12);
    expect(listSubclasses(db, 'barbarian').map((s) => s.index)).toContain('berserker');
    expect(getClass(db, 'srd:wizard')?.hitDie).toBe(6);
  });

  it('returns 20 base levels in order, and subclass levels separately', () => {
    const levels = getClassLevels(db, 'wizard');
    expect(levels).toHaveLength(20);
    expect(levels.map((l) => l.level)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(getClassLevel(db, 'wizard', 5)?.spellSlots).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
    expect(getSubclassLevels(db, 'berserker').map((l) => l.level)).toContain(3);
  });
});

describe('races, backgrounds and traits', () => {
  it('reads races, subraces and traits', () => {
    expect(listRaces(db).length).toBeGreaterThanOrEqual(9);
    expect(getRace(db, 'dwarf')?.speed).toBe(25);
    expect(listSubraces(db, 'dwarf').map((s) => s.index)).toContain('hill-dwarf');
    const traitIndexes = getRace(db, 'dwarf')?.traitIndexes ?? [];
    expect(getTraits(db, traitIndexes).map((t) => t.index)).toEqual(traitIndexes);
    expect(getBackground(db, 'acolyte')?.name).toBe('Acolyte');
  });
});

describe('equipment and magic items', () => {
  it('reads equipment and categories', () => {
    expect(getEquipment(db, 'longsword')?.costCp).toBe(1500);
    expect(getManyEquipment(db, ['dagger', 'club']).map((e) => e.index)).toEqual([
      'dagger',
      'club',
    ]);
    expect(listEquipment(db, { category: 'weapon' }).every((e) => e.category === 'weapon')).toBe(
      true,
    );
    expect(listEquipmentCategories(db).map((c) => c.index)).toContain('armor');
    expect(listEquipment(db, { query: 'sword' }).length).toBeGreaterThan(2);
  });

  it('filters magic items', () => {
    const rare = listMagicItems(db, { rarity: 'Rare', source: 'srd-5.1' });
    expect(rare.length).toBeGreaterThan(5);
    const attune = listMagicItems(db, { requiresAttunement: true, source: 'srd-5.1' });
    expect(attune.every((m) => m.requiresAttunement === 1)).toBe(true);
  });
});

describe('monsters', () => {
  it('filters by challenge rating including fractions', () => {
    const weak = listMonsters(db, { maxCr: 0.5, source: 'srd-5.1' });
    expect(weak.length).toBeGreaterThan(20);
    expect(weak.every((m) => m.cr <= 0.5)).toBe(true);
    const mid = listMonsters(db, { minCr: 5, maxCr: 5, source: 'srd-5.1' });
    expect(mid.every((m) => m.cr === 5)).toBe(true);
  });

  it('orders by CR then name and reads a stat block', () => {
    const all = listMonsters(db, { source: 'srd-5.1' });
    expect(all.map((m) => m.cr)).toEqual([...all.map((m) => m.cr)].sort((a, b) => a - b));
    const goblin = getMonster(db, 'goblin');
    expect(goblin).toMatchObject({ cr: 0.25, size: 'Small' });
    expect(goblin?.stats?.dex).toBe(14);
  });

  it('filters by type and finds Open5e creatures', () => {
    expect(listMonsters(db, { type: 'dragon', source: 'srd-5.1' }).length).toBeGreaterThan(10);
    expect(listMonsters(db, { source: 'tob-2023' }).length).toBeGreaterThan(300);
  });
});

describe('conditions, rules and features', () => {
  it('lists the 15 conditions', () => {
    expect(listConditions(db)).toHaveLength(15);
  });

  it('reads rule sections and class features', () => {
    expect(getRuleSection(db, 'the-order-of-combat')?.ruleIndex).toBe('combat');
    const early = listFeatures(db, { classIndex: 'fighter', subclassIndex: null, maxLevel: 2 });
    expect(early.map((f) => f.index)).toContain('action-surge-1-use');
    expect(early.every((f) => (f.level ?? 0) <= 2)).toBe(true);
  });
});

describe('loadLookups', () => {
  it('loads referenced records into maps and tolerates unknown refs', () => {
    const l = loadLookups(db, {
      classes: ['srd:fighter', 'fighter'],
      spells: ['fireball', 'gone-from-srd'],
      equipment: ['longsword'],
      conditions: ['poisoned'],
    });
    expect([...l.classes.keys()]).toEqual(['fighter']);
    expect([...l.spells.keys()]).toEqual(['fireball']);
    expect(l.equipment.get('longsword')?.name).toBe('Longsword');
    expect(l.conditions.has('poisoned')).toBe(true);
    expect(l.features.size).toBe(0);
  });
});
