/** @jest-environment node */
import { deriveCharacter } from '@/rules/character/derive';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { snapshotFromAggregate } from '@/features/sheet/snapshot';
import { createTestUserDb } from '@/test/db';
import { createTestSrdDb } from '@/test/srd-db';

import { createCharacter, getAggregate } from './characters';
import { setClock } from './common';
import { applyLevelUp } from './level-up';

const { db: srd, close } = createTestSrdDb();
afterAll(close);
afterEach(() => setClock());

const settings = { encumbranceVariant: 'standard' as const, coinWeight: false };
const derive = (t: ReturnType<typeof createTestUserDb>, id: string) => {
  const snap = snapshotFromAggregate(getAggregate(t.db, id)!, settings);
  return deriveCharacter(snap, loadRulesLookups(srd, snap));
};

function fighter() {
  setClock(() => 1000);
  const t = createTestUserDb();
  const id = createCharacter(t.db, {
    name: 'Brannoc',
    raceRef: 'srd:human',
    abilities: { str: 15, dex: 13, con: 14, int: 12, wis: 10, cha: 8 },
    classes: [{ classRef: 'srd:fighter', level: 1 }],
    hpCurrent: 12,
  });
  return { t, id };
}

describe('applyLevelUp', () => {
  it('levels an existing class: records the die, adds HP, and the engine agrees', () => {
    const { t, id } = fighter();
    setClock(() => 2000);
    applyLevelUp(t.db, id, { classRef: 'srd:fighter', hitDie: 10, hpDie: 6, hpGain: 8 }); // 6 + Con 2
    const agg = getAggregate(t.db, id)!;
    expect(agg.classes[0]).toMatchObject({ level: 2, hpRolls: [6] });
    expect(agg.character).toMatchObject({ hpCurrent: 20, updatedAt: 2000 });
    expect(derive(t, id).hp.max.value).toBe(20);
  });

  it('fills skipped levels with the average so rolls stay positional', () => {
    const { t, id } = fighter();
    // Pretend the character is level 3 with nothing recorded, then level to 4 with a rolled 9.
    t.sqlite.prepare('update character_classes set level = 3 where character_id = ?').run(id);
    applyLevelUp(t.db, id, { classRef: 'srd:fighter', hitDie: 10, hpDie: 9, hpGain: 11 });
    expect(getAggregate(t.db, id)!.classes[0]!.hpRolls).toEqual([6, 6, 9]);
  });

  it('stores the Ability Score Improvement and it changes the scores', () => {
    const { t, id } = fighter();
    t.sqlite.prepare('update character_classes set level = 3 where character_id = ?').run(id);
    applyLevelUp(t.db, id, {
      classRef: 'srd:fighter',
      hitDie: 10,
      hpDie: 6,
      hpGain: 8,
      asi: { str: 2 },
    });
    const agg = getAggregate(t.db, id)!;
    expect(agg.choices.find((c) => c.key === 'level:fighter:4:asi')?.value).toEqual({ str: 2 });
    expect(derive(t, id).abilities.str.score.value).toBe(15 + 1 + 2); // base + human + ASI
  });

  it('sets the subclass at the right level', () => {
    const { t, id } = fighter();
    t.sqlite.prepare('update character_classes set level = 2 where character_id = ?').run(id);
    applyLevelUp(t.db, id, {
      classRef: 'srd:fighter',
      hitDie: 10,
      hpDie: 6,
      hpGain: 8,
      subclassRef: 'srd:champion',
    });
    expect(getAggregate(t.db, id)!.classes[0]).toMatchObject({
      level: 3,
      subclassRef: 'srd:champion',
    });
    expect(derive(t, id).features).toContain('improved-critical');
  });

  it('multiclassing adds a class at level 1 with its proficiencies, once', () => {
    const { t, id } = fighter();
    applyLevelUp(t.db, id, {
      classRef: 'srd:rogue',
      hitDie: 8,
      hpDie: 5,
      hpGain: 7,
      proficiencies: ['light-armor', 'thieves-tools'],
    });
    const agg = getAggregate(t.db, id)!;
    expect(agg.classes.map((c) => [c.classRef, c.level, c.ordinal])).toEqual([
      ['srd:fighter', 1, 0],
      ['srd:rogue', 1, 1],
    ]);
    expect(agg.classes[1]!.hpRolls).toEqual([5]);
    expect(agg.proficiencies.map((p) => `${p.kind}:${p.ref}`).sort()).toEqual([
      'armor:light-armor',
      'tool:thieves-tools',
    ]);

    // Taking a second rogue level does not repeat the proficiencies.
    applyLevelUp(t.db, id, {
      classRef: 'srd:rogue',
      hitDie: 8,
      hpDie: 5,
      hpGain: 7,
      proficiencies: ['light-armor', 'thieves-tools'],
    });
    expect(getAggregate(t.db, id)!.proficiencies).toHaveLength(2);
    expect(derive(t, id).totalLevel).toBe(3);
    expect(derive(t, id).proficiencies.armor).toContain('light-armor');
  });

  it('adds the skill chosen on a first level in a new class, and skips one already known', () => {
    const { t, id } = fighter();
    applyLevelUp(t.db, id, {
      classRef: 'srd:rogue',
      hitDie: 8,
      hpDie: 5,
      hpGain: 7,
      skills: ['skill-stealth'],
    });
    expect(derive(t, id).skills.stealth!.level).toBe('proficient');

    // A second level in the class does not add skills again.
    applyLevelUp(t.db, id, {
      classRef: 'srd:rogue',
      hitDie: 8,
      hpDie: 5,
      hpGain: 7,
      skills: ['skill-persuasion'],
    });
    const skillRows = getAggregate(t.db, id)!.proficiencies.filter((p) => p.kind === 'skill');
    expect(skillRows.map((p) => p.ref)).not.toContain('skill-persuasion');
  });

  it('replaces an earlier choice for the same level instead of duplicating it', () => {
    const { t, id } = fighter();
    t.sqlite.prepare('update character_classes set level = 3 where character_id = ?').run(id);
    applyLevelUp(t.db, id, {
      classRef: 'srd:fighter',
      hitDie: 10,
      hpDie: 6,
      hpGain: 8,
      asi: { str: 2 },
    });
    t.sqlite.prepare('update character_classes set level = 3 where character_id = ?').run(id);
    applyLevelUp(t.db, id, {
      classRef: 'srd:fighter',
      hitDie: 10,
      hpDie: 6,
      hpGain: 8,
      asi: { dex: 2 },
    });
    const asis = getAggregate(t.db, id)!.choices.filter((c) => c.key === 'level:fighter:4:asi');
    expect(asis).toHaveLength(1);
    expect(asis[0]!.value).toEqual({ dex: 2 });
  });

  it('throws for a missing character and changes nothing', () => {
    const t = createTestUserDb();
    expect(() =>
      applyLevelUp(t.db, 'nope', { classRef: 'srd:fighter', hitDie: 10, hpDie: 6, hpGain: 8 }),
    ).toThrow('Character not found');
  });
});
