import { getTableColumns, inArray } from 'drizzle-orm';

import type { UserDb } from '@/db/user/repos/common';

import { BACKUP_APP, BACKUP_FORMAT_VERSION, type BackupFile, type BackupRow } from './format';
import { BACKUP_TABLES } from './tables';

const hbIds = (refs: unknown[]): string[] => [
  ...new Set(
    refs.flatMap((r) => (typeof r === 'string' && r.startsWith('hb:') ? [r.slice(3)] : [])),
  ),
];

/**
 * Collect user data into a backup file. Without `characterIds` it is a full backup of everything.
 * With them it holds just those characters, their notes and history, and the homebrew they use;
 * it has no campaign or encounter links, so it can be merged into any other copy of the app.
 */
export function buildBackup(
  db: UserDb,
  opts: { characterIds?: string[]; now?: number } = {},
): BackupFile {
  const tables: Record<string, BackupRow[]> = {};
  const ids = opts.characterIds;

  if (!ids) {
    for (const def of BACKUP_TABLES) {
      tables[def.name] = db.select().from(def.table).all() as BackupRow[];
    }
  } else {
    const characterTable = BACKUP_TABLES.find((t) => t.name === 'characters')!;
    for (const def of BACKUP_TABLES) tables[def.name] = [];
    tables.characters = (
      ids.length > 0
        ? db
            .select()
            .from(characterTable.table)
            .where(inArray(getTableColumns(characterTable.table).id!, ids))
            .all()
        : []
    ).map((c) => ({ ...(c as BackupRow), campaignId: null }));

    const owned = [
      'character_classes',
      'character_choices',
      'character_proficiencies',
      'modifiers',
      'character_spells',
      'spell_slot_usage',
      'resources',
      'character_conditions',
      'inventory_items',
      'notes',
      'activity_log',
    ];
    for (const def of BACKUP_TABLES.filter((t) => owned.includes(t.name))) {
      const column = getTableColumns(def.table).characterId!;
      const rows = (
        ids.length > 0 ? db.select().from(def.table).where(inArray(column, ids)).all() : []
      ) as BackupRow[];
      tables[def.name] = rows.map((r) => {
        if (def.name === 'notes') return { ...r, campaignId: null };
        if (def.name === 'activity_log') return { ...r, encounterId: null };
        return r;
      });
    }

    // The homebrew items and spells these characters carry.
    const wanted = hbIds([
      ...tables.inventory_items!.map((r) => r.itemRef),
      ...tables.character_spells!.map((r) => r.spellRef),
    ]);
    const hb = BACKUP_TABLES.find((t) => t.name === 'homebrew')!;
    tables.homebrew =
      wanted.length > 0
        ? (db
            .select()
            .from(hb.table)
            .where(inArray(getTableColumns(hb.table).id!, wanted))
            .all() as BackupRow[])
        : [];
  }

  return {
    app: BACKUP_APP,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: opts.now ?? Date.now(),
    scope: ids ? 'characters' : 'full',
    tables,
  };
}

export const serializeBackup = (file: BackupFile): string => JSON.stringify(file);

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "mimic-backup-2026-03-14.json" or "mimic-character-brannoc-2026-03-14.json". */
export function backupFileName(when: Date, characterName?: string): string {
  const part = characterName ? `character-${slug(characterName) || 'export'}` : 'backup';
  return `mimic-${part}-${isoDate(when)}.json`;
}
