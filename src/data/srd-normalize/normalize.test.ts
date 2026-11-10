/** @jest-environment node */
// These tests run the normalizers against the real vendored 5e-database files.
import fs from 'fs';
import path from 'path';

import { costToCp } from './equipment';
import { normalizeSrd, type RawSrd } from './index';

function loadRaw(): RawSrd {
  const base = path.join(__dirname, '..', '..', '..', 'data', '5e-database');
  const raw: RawSrd = {};
  for (const f of fs.readdirSync(base).filter((n) => n.startsWith('5e-SRD-') && n.endsWith('.json'))) {
    raw[f.replace('5e-SRD-', '').replace('.json', '')] = JSON.parse(
      fs.readFileSync(path.join(base, f), 'utf8'),
    ) as unknown[];
  }
  return raw;
}

const srd = normalizeSrd(loadRaw());
const byIndex = <T extends { index: string }>(rows: T[], index: string): T => {
  const row = rows.find((r) => r.index === index);
  if (!row) throw new Error(`missing ${index}`);
  return row;
};

describe('counts', () => {
  it('imports the expected volumes', () => {
    expect(srd.classes).toHaveLength(12);
    expect(srd.spells.length).toBeGreaterThan(300);
    expect(srd.monsters.length).toBeGreaterThan(300);
    expect(srd.conditions).toHaveLength(15);
    expect(srd.abilityScores).toHaveLength(6);
    expect(srd.skills).toHaveLength(18);
  });
});

describe('choices', () => {
  it('flattens the fighter skill choice', () => {
    const fighter = byIndex(srd.classes, 'fighter');
    const choice = fighter.proficiencyChoices[0] as { id: string; choose: number; options: { ref: string }[] };
    expect(choice.id).toBe('class:fighter:proficiencies:0');
    expect(choice.choose).toBe(2);
    expect(choice.options.map((o) => o.ref)).toContain('skill-athletics');
    expect(choice.options).toHaveLength(8);
  });

  it('flattens the half-elf ability choice', () => {
    const half = byIndex(srd.races, 'half-elf');
    const c = half.abilityBonusChoice as { choose: number; options: { ref: string }[] };
    expect(c.choose).toBe(2);
    expect(c.options.map((o) => o.ref)).toEqual(expect.arrayContaining(['str', 'dex', 'con', 'int', 'wis']));
    expect(half.abilityBonuses).toEqual([{ ability: 'cha', bonus: 2 }]);
  });

  it('keeps item counts for single items and bundles', () => {
    type Opt = { ref: string; count?: number; items?: { ref: string; count: number }[] };
    const fighter = byIndex(srd.classes, 'fighter');
    const options = (fighter.startingEquipment as { choices: { options: Opt[] }[] }).choices.flatMap(
      (c) => c.options,
    );
    // "(a) chain mail": a single item
    expect(options.find((o) => o.ref === 'chain-mail')).toMatchObject({ count: 1 });
    // "(b) leather armor, longbow, and 20 arrows": a bundle with quantities
    const bundle = options.find((o) => o.ref.includes('longbow') && o.ref.includes('leather-armor'));
    expect(bundle?.items).toEqual(
      expect.arrayContaining([
        { ref: 'leather-armor', count: 1 },
        { ref: 'longbow', count: 1 },
        { ref: 'arrow', count: 20 },
      ]),
    );
  });

  it('turns nested equipment choices into category refs', () => {
    const fighter = byIndex(srd.classes, 'fighter');
    const refs = (fighter.startingEquipment as { choices: { options: { ref: string }[] }[] }).choices.flatMap((c) =>
      c.options.map((o) => o.ref),
    );
    expect(refs).toContain('chain-mail');
    expect(refs.some((r) => r.startsWith('category:'))).toBe(true);
  });
});

describe('classes', () => {
  it('reads core class data', () => {
    const wizard = byIndex(srd.classes, 'wizard');
    expect(wizard.hitDie).toBe(6);
    expect(wizard.savingThrows).toEqual(['int', 'wis']);
    expect(wizard.spellcastingAbility).toBe('int');
    expect(byIndex(srd.classes, 'fighter').spellcastingAbility).toBeNull();
  });

  it('reads multiclass prerequisites', () => {
    const fighter = byIndex(srd.classes, 'fighter').multiclassPrereqs as {
      choose: number;
      abilities: { ability: string; min: number }[];
    };
    expect(fighter.abilities).toEqual(
      expect.arrayContaining([
        { ability: 'str', min: 13 },
        { ability: 'dex', min: 13 },
      ]),
    );
    expect(fighter.choose).toBe(1);
  });
});

describe('class levels', () => {
  it('gives the level 5 wizard its spell slots', () => {
    const row = srd.classLevels.find((l) => l.id === 'wizard-5');
    expect(row?.spellSlots).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
    expect(row?.cantripsKnown).toBe(4);
    expect(row?.profBonus).toBe(3);
  });

  it('keeps non-casters without a slots array and ids unique', () => {
    expect(srd.classLevels.find((l) => l.id === 'fighter-1')?.spellSlots).toBeNull();
    const ids = srd.classLevels.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('namespaces subclass levels', () => {
    expect(srd.classLevels.some((l) => l.id === 'barbarian-berserker-3')).toBe(true);
  });
});

describe('spells', () => {
  it('normalizes fireball', () => {
    const f = byIndex(srd.spells, 'fireball');
    expect(f.level).toBe(3);
    expect(f.school).toBe('evocation');
    expect(f.concentration).toBe(0);
    expect(f.components).toEqual(['V', 'S', 'M']);
    expect(f.classIndexes).toEqual(expect.arrayContaining(['sorcerer', 'wizard']));
    expect(f.desc).toContain('\n\n');
    expect(srd.spellClasses).toContainEqual({ spellIndex: 'fireball', classIndex: 'wizard' });
  });
});

describe('equipment', () => {
  it('converts costs to copper', () => {
    expect(costToCp({ quantity: 1, unit: 'gp' })).toBe(100);
    expect(costToCp({ quantity: 5, unit: 'sp' })).toBe(50);
    expect(costToCp({ quantity: 2, unit: 'pp' })).toBe(2000);
    expect(costToCp({ quantity: 1, unit: 'ep' })).toBe(50);
    expect(costToCp({ quantity: 1, unit: 'xx' })).toBeNull();
    expect(costToCp(undefined)).toBeNull();
  });

  it('normalizes weapons and armor', () => {
    const club = byIndex(srd.equipment, 'club');
    expect(club.costCp).toBe(10);
    expect(club.weapon).toMatchObject({ category: 'Simple', melee: true, damage: { dice: '1d4' } });
    const padded = byIndex(srd.equipment, 'padded-armor');
    expect(padded.armor).toMatchObject({ base: 11, dexBonus: true, stealthDisadvantage: true });
    expect(padded.costCp).toBe(500);
  });
});

describe('monsters', () => {
  it('normalizes the first monster including its speed object', () => {
    const m = srd.monsters[0]!;
    expect(m.cr).toBeGreaterThanOrEqual(0);
    expect(m.hp).toBeGreaterThan(0);
    expect(m.ac).toBeGreaterThan(0);
    expect(typeof m.speed?.walk).toBe('string');
    expect(m.stats).toHaveProperty('dex');
  });

  it('handles fractional challenge ratings', () => {
    expect(srd.monsters.some((m) => m.cr === 0.5)).toBe(true);
  });
});

describe('rules and search', () => {
  it('links rule sections to their parent chapter', () => {
    expect(srd.ruleSections.find((r) => r.index === 'the-order-of-combat')?.ruleIndex).toBe('combat');
  });

  it('builds search rows for spells', () => {
    const row = srd.search.find((s) => s.kind === 'spell' && s.ref === 'fireball');
    expect(row?.name).toBe('Fireball');
    expect(row?.body).not.toMatch(/[#*|]/);
  });

  it('normalizes every SRD choice shape without dropping anything', () => {
    // Unsupported shapes are skipped with a warning; for the SRD there must be none.
    expect(srd.warnings).toEqual([]);
  });

  it('supports plain-string options (ranger favored enemy)', () => {
    const f = byIndex(srd.features, 'favored-enemy-1-type');
    const choice = f.choice as { options: { ref: string }[] };
    expect(choice.options.map((o) => o.ref)).toContain('undead');
  });

  it('supports nested groups (monk tool or instrument)', () => {
    const monk = byIndex(srd.classes, 'monk');
    const nested = (monk.proficiencyChoices as { options: { options?: unknown[]; choose?: number }[] }[])
      .flatMap((c) => c.options)
      .find((o) => o.options);
    expect(nested?.choose).toBe(1);
    expect(nested?.options?.length).toBeGreaterThan(3);
  });
});
