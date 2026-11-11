/** @jest-environment node */
import { setIdGenerator } from '@/domain/ids';
import { createCampaign } from '@/db/user/repos/campaigns';
import { createCharacter, getAggregate } from '@/db/user/repos/characters';
import { setClock } from '@/db/user/repos/common';
import { addCombatants, createEncounter } from '@/db/user/repos/encounters';
import { createHomebrew } from '@/db/user/repos/homebrew';
import { addItem } from '@/db/user/repos/inventory';
import { createNote, searchNotes } from '@/db/user/repos/notes';
import { addRoll } from '@/db/user/repos/rolls';
import { searchHomebrew } from '@/db/user/search';
import { seededRng } from '@/rules/dice/rng';
import { rollDice } from '@/rules/dice/roll';
import { createTestUserDb } from '@/test/db';

import { autoFileName, preMigrationFileName, type BackupStore } from './auto';
import { buildBackup } from './export';
import { countRows } from './format';
import { resetUserData, wipeStoredBackups } from './reset';

let n = 0;
beforeEach(() => {
  n = 0;
  setClock(() => 1000 + n);
  setIdGenerator(() => `id${String(n++).padStart(5, '0')}`);
});
afterEach(() => {
  setClock();
  setIdGenerator();
});

describe('resetUserData', () => {
  it('removes everything, including history and search indexes', () => {
    const t = createTestUserDb();
    const campaign = createCampaign(t.db, { name: 'Lost Mine' }).id;
    const c = createCharacter(t.db, {
      name: 'Aelindra',
      raceRef: 'srd:elf',
      campaignId: campaign,
      classes: [{ classRef: 'srd:wizard', level: 1 }],
      abilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
    } as never);
    addItem(t.db, c, { customName: 'Rope' });
    createNote(t.db, { characterId: c, title: 'Plan', body: 'Rob the vault' });
    createHomebrew(t.db, { kind: 'condition', name: 'Dazzled', data: { desc: 'Cannot see.' } });
    const enc = createEncounter(t.db, { name: 'Ambush' });
    addCombatants(t.db, enc, [{ kind: 'custom', name: 'Trap', hpMax: 5, ac: 10 }]);
    addRoll(t.db, { result: rollDice('1d20', seededRng(1)) });
    expect(countRows(buildBackup(t.db))).toBeGreaterThan(5);
    expect(searchNotes(t.db, 'vault')).toHaveLength(1);

    resetUserData(t.db);

    expect(countRows(buildBackup(t.db))).toBe(0);
    expect(t.sqlite.prepare('select count(*) as n from roll_history').get()).toEqual({ n: 0 });
    expect(searchNotes(t.db, 'vault')).toEqual([]);
    expect(searchHomebrew(t.db, 'dazzled')).toEqual([]);
    expect(t.sqlite.prepare('select count(*) as n from notes_fts').get()).toEqual({ n: 0 });
    expect(getAggregate(t.db, c)).toBeUndefined();
    t.sqlite.close();
  });

  it('works on an empty database and leaves it usable', () => {
    const t = createTestUserDb();
    resetUserData(t.db);
    const id = createNote(t.db, { title: 'Fresh start' });
    expect(searchNotes(t.db, 'fresh')[0]!.id).toBe(id);
    t.sqlite.close();
  });
});

describe('wipeStoredBackups', () => {
  it('removes only the app’s own copies', () => {
    const files = new Map<string, string>([
      [autoFileName(1_700_000_000_000), '{}'],
      [preMigrationFileName(1_700_000_100_000, 1, 2), '{}'],
      ['holiday.jpg', 'x'],
    ]);
    const store: BackupStore = {
      list: () => [...files.keys()],
      write: (k, v) => void files.set(k, v),
      read: (k) => files.get(k) ?? '',
      remove: (k) => void files.delete(k),
    };
    expect(wipeStoredBackups(store)).toBe(2);
    expect([...files.keys()]).toEqual(['holiday.jpg']);
    expect(wipeStoredBackups(store)).toBe(0);
  });
});
