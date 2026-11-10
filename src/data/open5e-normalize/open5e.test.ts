/** @jest-environment node */
import fs from 'fs';
import path from 'path';

import { namespacedIndex, normalizeOpen5e, type Open5eDocument } from './index';

const root = path.join(__dirname, '..', '..', '..', 'data', 'open5e');

function loadDoc(publisher: string, key: string): Open5eDocument {
  const dir = path.join(root, publisher, key);
  const files: Record<string, unknown[]> = {};
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json') && n !== 'Document.json')) {
    files[f.replace('.json', '')] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as unknown[];
  }
  return { key, files };
}

describe('namespacedIndex', () => {
  it('strips the document prefix and namespaces the slug', () => {
    expect(namespacedIndex('tob-2023', 'tob-2023_abominable-beauty')).toBe('tob-2023:abominable-beauty');
    expect(namespacedIndex('x', 'plain')).toBe('x:plain');
  });
});

describe('normalizeOpen5e', () => {
  const content = normalizeOpen5e([
    loadDoc('kobold-press', 'tob-2023'),
    loadDoc('kobold-press', 'deepm'),
    loadDoc('kobold-press', 'vom'),
  ]);

  it('imports creatures with full stat blocks and namespaced ids', () => {
    const m = content.monsters.find((x) => x.index === 'tob-2023:abominable-beauty');
    expect(m?.source).toBe('tob-2023');
    expect(m?.cr).toBe(11);
    expect(m?.ac).toBe(18);
    expect(m?.speed?.walk).toBe('30 ft.');
    const data = JSON.parse(m?.data ?? '{}') as { actions: unknown[]; traits: unknown[] };
    expect(data.actions.length).toBeGreaterThan(0);
  });

  it('imports spells with SRD-style class ids', () => {
    const s = content.spells.find((x) => x.index === 'deepm:abhorrent-apparition');
    expect(s?.level).toBe(4);
    expect(s?.castingTime).toBe('1 action');
    expect(s?.classIndexes).toEqual(['bard', 'sorcerer', 'wizard']);
    expect(s?.components).toEqual(['M']);
    expect(content.spellClasses).toContainEqual({
      spellIndex: 'deepm:abhorrent-apparition',
      classIndex: 'wizard',
    });
  });

  it('imports magic items and keeps every id unique', () => {
    expect(content.magicItems.length).toBeGreaterThan(500);
    const ids = [
      ...content.spells.map((s) => s.index),
      ...content.monsters.map((m) => m.index),
      ...content.magicItems.map((i) => i.index),
    ];
    // Spells, monsters and items live in separate tables, so check uniqueness per table.
    for (const list of [content.spells, content.monsters, content.magicItems]) {
      expect(new Set(list.map((r) => r.index)).size).toBe(list.length);
    }
    expect(ids.every((i) => i.includes(':'))).toBe(true);
  });
});
