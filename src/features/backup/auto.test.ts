/** @jest-environment node */
import { setIdGenerator } from '@/domain/ids';
import { createCharacter } from '@/db/user/repos/characters';
import { setClock } from '@/db/user/repos/common';
import { createHomebrew } from '@/db/user/repos/homebrew';
import { addItem } from '@/db/user/repos/inventory';
import { createNote } from '@/db/user/repos/notes';
import { addSpell } from '@/db/user/repos/spells';
import { createTestUserDb } from '@/test/db';

import {
  AUTO_INTERVAL_MS,
  AUTO_KEEP,
  PRE_MIGRATION_KEEP,
  autoFileName,
  describeBackupFile,
  filesToDelete,
  isDue,
  listBackups,
  pendingMigrations,
  preMigrationFileName,
  runAutoBackup,
  runPreMigrationBackup,
  type BackupStore,
} from './auto';
import { buildBackup } from './export';
import { importBackup, parseBackup } from './import';
import { buildBackupFromSql } from './raw';

/** An in-memory file store. */
function memoryStore(
  initial: Record<string, string> = {},
): BackupStore & { files: Map<string, string> } {
  const files = new Map(Object.entries(initial));
  return {
    files,
    list: () => [...files.keys()],
    write: (n, t) => void files.set(n, t),
    read: (n) => {
      const t = files.get(n);
      if (t === undefined) throw new Error('missing');
      return t;
    },
    remove: (n) => void files.delete(n),
  };
}

const DAY = AUTO_INTERVAL_MS;
const T0 = Date.UTC(2026, 2, 1, 10, 0, 0);
const content = (text = '{}', empty = false) => ({ text, empty });

describe('isDue', () => {
  it('is due when never done, and after 24 hours', () => {
    expect(isDue(null, T0)).toBe(true);
    expect(isDue(T0, T0 + DAY - 1)).toBe(false);
    expect(isDue(T0, T0 + DAY)).toBe(true);
    expect(isDue(T0, T0 + 5 * DAY)).toBe(true);
  });

  it('recovers when the clock moved backwards', () => {
    expect(isDue(T0 + 10 * DAY, T0)).toBe(true);
  });
});

describe('file names', () => {
  it('round trip through describeBackupFile, in time order', () => {
    const a = autoFileName(T0);
    expect(a).toBe('auto-2026-03-01T10-00-00-000Z.json');
    expect(describeBackupFile(a)).toEqual({ name: a, kind: 'auto', at: T0 });
    const p = preMigrationFileName(T0 + 5, 1, 2);
    expect(p).toBe('pre-migration-v1-to-v2-2026-03-01T10-00-00-005Z.json');
    expect(describeBackupFile(p)).toEqual({ name: p, kind: 'pre-migration', at: T0 + 5 });
    expect(autoFileName(T0) < autoFileName(T0 + 1000)).toBe(true);
  });

  it('ignores files that are not ours', () => {
    for (const n of [
      'notes.txt',
      'auto-.json',
      'auto-2026-13-40T99-99-99-000Z.json',
      'mimic-backup-2026-03-14.json',
    ]) {
      expect(describeBackupFile(n)).toBeNull();
    }
  });
});

describe('rotation', () => {
  const names = (count: number, kind: 'auto' | 'pre') =>
    Array.from({ length: count }, (_, i) =>
      kind === 'auto' ? autoFileName(T0 + i * DAY) : preMigrationFileName(T0 + i * DAY, i, i + 1),
    );

  it('keeps the newest N and deletes the rest, oldest first', () => {
    const all = names(10, 'auto');
    const del = filesToDelete(all, 'auto', AUTO_KEEP);
    expect(del).toHaveLength(3);
    expect(del.sort()).toEqual(all.slice(0, 3).sort());
    expect(filesToDelete(names(7, 'auto'), 'auto', AUTO_KEEP)).toEqual([]);
    expect(filesToDelete([], 'auto', AUTO_KEEP)).toEqual([]);
    expect(filesToDelete(all, 'auto', 0)).toHaveLength(10);
  });

  it('treats each kind separately and leaves foreign files alone', () => {
    const mixed = [...names(9, 'auto'), ...names(4, 'pre'), 'my-notes.txt'];
    const delAuto = filesToDelete(mixed, 'auto', AUTO_KEEP);
    const delPre = filesToDelete(mixed, 'pre-migration', PRE_MIGRATION_KEEP);
    expect(delAuto).toHaveLength(2);
    expect(delAuto.every((n) => n.startsWith('auto-'))).toBe(true);
    expect(delPre).toHaveLength(1);
    expect(delPre.every((n) => n.startsWith('pre-migration-'))).toBe(true);
    expect([...delAuto, ...delPre]).not.toContain('my-notes.txt');
  });

  it('lists backups newest first', () => {
    const store = memoryStore({ 'readme.txt': '' });
    for (const n of names(3, 'auto')) store.write(n, '{}');
    expect(listBackups(store).map((b) => b.at)).toEqual([T0 + 2 * DAY, T0 + DAY, T0]);
  });
});

describe('runAutoBackup', () => {
  const build = jest.fn(() => content('{"x":1}'));
  beforeEach(() => build.mockClear());

  it('does nothing when disabled, not due, or empty', () => {
    const store = memoryStore();
    expect(runAutoBackup({ now: T0, enabled: false, lastAt: null, build, store })).toMatchObject({
      ran: false,
      reason: 'disabled',
    });
    expect(
      runAutoBackup({ now: T0 + 1000, enabled: true, lastAt: T0, build, store }),
    ).toMatchObject({
      ran: false,
      reason: 'not-due',
    });
    expect(
      runAutoBackup({
        now: T0,
        enabled: true,
        lastAt: null,
        build: () => content('{}', true),
        store,
      }),
    ).toMatchObject({ ran: false, reason: 'empty' });
    expect(build).not.toHaveBeenCalled();
    expect(store.files.size).toBe(0);
  });

  it('writes the file when due', () => {
    const store = memoryStore();
    const r = runAutoBackup({ now: T0, enabled: true, lastAt: null, build, store });
    expect(r).toEqual({ ran: true, name: autoFileName(T0), deleted: [] });
    expect(store.read(autoFileName(T0))).toBe('{"x":1}');
  });

  it('simulated week and a half: at most one a day, and only the last 7 are kept', () => {
    const store = memoryStore();
    let last: number | null = null;
    let runs = 0;
    // The app comes to the background six times a day for 10 days.
    for (let day = 0; day < 10; day++) {
      for (let k = 0; k < 6; k++) {
        const now = T0 + day * DAY + k * 3 * 60 * 60 * 1000;
        const r = runAutoBackup({ now, enabled: true, lastAt: last, build, store });
        if (r.ran) {
          last = now;
          runs++;
        }
      }
    }
    expect(runs).toBe(10);
    expect(store.files.size).toBe(AUTO_KEEP);
    const kept = listBackups(store).map((b) => b.at);
    expect(Math.min(...kept)).toBe(T0 + 3 * DAY); // days 0-2 were rotated out
    expect(Math.max(...kept)).toBe(T0 + 9 * DAY);
  });

  it('never touches pre-migration copies or other files when rotating', () => {
    const store = memoryStore({ 'photo.jpg': 'x', [preMigrationFileName(T0 - DAY, 1, 2)]: '{}' });
    for (let i = 0; i < 9; i++) {
      runAutoBackup({
        now: T0 + i * DAY,
        enabled: true,
        lastAt: i === 0 ? null : T0 + (i - 1) * DAY,
        build,
        store,
      });
    }
    expect(store.files.has('photo.jpg')).toBe(true);
    expect(store.files.has(preMigrationFileName(T0 - DAY, 1, 2))).toBe(true);
  });
});

describe('runPreMigrationBackup', () => {
  it('writes a copy named after the versions and keeps the last three', () => {
    const store = memoryStore();
    for (let i = 0; i < 5; i++) {
      const r = runPreMigrationBackup({
        now: T0 + i * 1000,
        from: i,
        to: i + 1,
        build: () => content('{"d":1}'),
        store,
      });
      expect(r.ran).toBe(true);
    }
    expect(store.files.size).toBe(PRE_MIGRATION_KEEP);
    expect(listBackups(store).every((b) => b.kind === 'pre-migration')).toBe(true);
    expect(store.list().some((n) => n.includes('v4-to-v5'))).toBe(true);
    expect(store.list().some((n) => n.includes('v0-to-v1'))).toBe(false);
  });

  it('skips an empty database', () => {
    const store = memoryStore();
    expect(
      runPreMigrationBackup({ now: T0, from: 1, to: 2, build: () => content('{}', true), store }),
    ).toMatchObject({ ran: false, reason: 'empty' });
    expect(store.files.size).toBe(0);
  });
});

describe('pendingMigrations', () => {
  it('counts migrations not yet applied; a fresh install has nothing to protect', () => {
    expect(pendingMigrations(null, 3)).toBe(0);
    expect(pendingMigrations(2, 3)).toBe(1);
    expect(pendingMigrations(3, 3)).toBe(0);
    expect(pendingMigrations(5, 3)).toBe(0);
  });
});

describe('raw backup from SQL', () => {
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

  function populated() {
    const t = createTestUserDb();
    const c = createCharacter(t.db, {
      name: 'Aelindra',
      raceRef: 'srd:elf',
      classes: [{ classRef: 'srd:wizard', level: 3, hpRolls: [4, 5] }],
      abilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
    } as never);
    const hb = createHomebrew(t.db, {
      kind: 'item',
      name: 'Shield +1',
      data: { category: 'armor', modifiers: [{ target: 'ac', value: 1, label: '' }] },
    });
    addItem(t.db, c, { itemRef: `hb:${hb}` });
    addSpell(t.db, c, { spellRef: 'srd:shield', classRef: 'srd:wizard' });
    createNote(t.db, { characterId: c, title: 'Note', body: 'Body', tags: ['a', 'b'] });
    return t;
  }

  it('gives the same file as the normal export', () => {
    const t = populated();
    const raw = buildBackupFromSql(
      (name) => t.sqlite.prepare(`SELECT * FROM "${name}"`).all() as Record<string, unknown>[],
      0,
    );
    expect(raw).toEqual(buildBackup(t.db, { now: 0 }));
    t.sqlite.close();
  });

  it('restores like any other backup (json columns are parsed)', () => {
    const t = populated();
    const raw = buildBackupFromSql(
      (name) => t.sqlite.prepare(`SELECT * FROM "${name}"`).all() as Record<string, unknown>[],
    );
    const target = createTestUserDb();
    importBackup(target.db, parseBackup(JSON.stringify(raw)), 'replace');
    expect(buildBackup(target.db, { now: 0 })).toEqual(buildBackup(t.db, { now: 0 }));
    t.sqlite.close();
    target.sqlite.close();
  });

  it('skips tables that do not exist yet and columns an old schema lacks', () => {
    const file = buildBackupFromSql((name) =>
      name === 'campaigns'
        ? [{ id: 'c', name: 'Old', description: '', created_at: 1, updated_at: 1 }]
        : null,
    );
    expect(file.tables.campaigns).toEqual([
      { id: 'c', name: 'Old', description: '', createdAt: 1, updatedAt: 1 },
    ]);
    expect(file.tables.characters).toEqual([]);
    // The missing optional column (deleted_at) is filled in on restore.
    const target = createTestUserDb();
    importBackup(target.db, parseBackup(JSON.stringify(file)), 'replace');
    expect(buildBackup(target.db).tables.campaigns![0]).toMatchObject({ id: 'c', deletedAt: null });
    target.sqlite.close();
  });
});
