/** @jest-environment node */
import fs from 'fs';
import path from 'path';

import type { CharacterAggregate } from '@/db/user/repos/characters';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { deriveCharacter } from '@/rules/character/derive';
import type { CharacterSnapshot } from '@/rules/character/types';
import { createTestSrdDb } from '@/test/srd-db';

import { loadRestData } from './rest-data';

const { db, close } = createTestSrdDb();
afterAll(close);

const snapshot = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      '..',
      '..',
      'test',
      'fixtures',
      'golden',
      'fighter2-wizard1-hill-dwarf.json',
    ),
    'utf8',
  ),
).snapshot as CharacterSnapshot;

describe('loadRestData', () => {
  it('builds hit dice pools and class resources for a fighter 2 / wizard 1', () => {
    const sheet = deriveCharacter(snapshot, loadRulesLookups(db, snapshot));
    const aggregate = {
      character: {
        exhaustion: 1,
        deathSuccess: 0,
        deathFail: 0,
        concentrationSpellRef: null,
      },
      classes: [{ classRef: 'srd:fighter', hitDiceUsed: 1 }],
      resources: [{ key: 'action-surge', current: 0, maxOverride: null }],
      slotUsage: [
        { kind: 'standard', slotLevel: 1, used: 1 },
        { kind: 'pact', slotLevel: 1, used: 0 },
      ],
    } as unknown as CharacterAggregate;

    const data = loadRestData(db, { aggregate, snapshot, sheet });

    expect(data.classNames).toEqual({ fighter: 'Fighter', wizard: 'Wizard' });
    expect(data.state.hitDice).toEqual([
      { classIndex: 'fighter', die: 10, total: 2, used: 1 },
      { classIndex: 'wizard', die: 6, total: 1, used: 0 },
    ]);
    expect(data.resources.map((r) => [r.key, r.current, r.max, r.resetOn])).toEqual([
      ['second-wind', 1, 1, 'short'],
      ['action-surge', 0, 1, 'short'],
      ['arcane-recovery', 1, 1, 'long'],
    ]);
    expect(data.state.slotsUsed).toEqual({ standard: 1, pact: 0 });
    expect(data.state.hp.max).toBe(sheet.hp.max.value);
    expect(data.state.exhaustion).toBe(1);
    expect(data.conMod).toBe(sheet.abilities.con.modifier);
  });
});
