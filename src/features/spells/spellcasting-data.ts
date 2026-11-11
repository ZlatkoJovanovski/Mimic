/** Everything the Spells tab needs: slot totals and usage, per-class limits, and the spell list. */
import { getClasses, getClassLevels } from '@/db/srd/repos/classes';
import { getSpells } from '@/db/srd/repos/spells';
import type { SrdDb } from '@/db/srd/repos/common';
import type { CharacterAggregate } from '@/db/user/repos/characters';
import type { UserDb } from '@/db/user/repos/common';
import { getHomebrew } from '@/db/user/repos/homebrew';
import type { CharacterSnapshot, DerivedSheet } from '@/rules/character/types';
import { CASTER_STYLE, type CasterStyle } from '@/rules/spell-limits';
import type { SlotState } from '@/rules/spells/casting';
import { preparedLimit } from '@/rules/spells/prepared';
import { computeSlots, type SlotTotals } from '@/rules/spells/slots';

export interface CasterClassInfo {
  classIndex: string;
  name: string;
  level: number;
  style: CasterStyle | null;
  abilityMod: number;
  dc: number;
  attack: number;
  cantripsKnown: number | null;
  spellsKnown: number | null;
  /** Spells that can be prepared, or null for classes that do not prepare. */
  preparedLimit: number | null;
  /** Highest spell level this class can cast, from its own table (0 when none). */
  maxSpellLevel: number;
}

export interface SpellListEntry {
  id: string;
  spellRef: string;
  classRef: string;
  prepared: boolean;
  alwaysPrepared: boolean;
  name: string;
  level: number;
  school: string | null;
  concentration: boolean;
  ritual: boolean;
  castingTime: string | null;
  /** The user's own spell (shown with a badge). */
  homebrew: boolean;
}

export interface SpellcastingData {
  totals: SlotTotals;
  slotState: SlotState;
  casters: CasterClassInfo[];
  spells: SpellListEntry[];
  concentrationRef: string | null;
}

const highest = (row: readonly number[] | null | undefined) => {
  if (!row) return 0;
  for (let i = row.length - 1; i >= 0; i--) if ((row[i] ?? 0) > 0) return i + 1;
  return 0;
};

export function loadSpellcasting(
  db: SrdDb,
  input: { aggregate: CharacterAggregate; snapshot: CharacterSnapshot; sheet: DerivedSheet },
  user?: UserDb,
): SpellcastingData {
  const { aggregate, snapshot, sheet } = input;
  const names = new Map(
    getClasses(
      db,
      snapshot.classes.map((c) => c.classIndex),
    ).map((c) => [c.index, c.name]),
  );

  const slotClasses = [];
  const casters: CasterClassInfo[] = [];
  for (const c of snapshot.classes) {
    const row = getClassLevels(db, c.classIndex).find(
      (r) => r.level === c.level && !r.subclassIndex,
    );
    slotClasses.push({
      classIndex: c.classIndex,
      subclassIndex: c.subclassIndex,
      level: c.level,
      spellSlots: row?.spellSlots ?? null,
    });
    const derived = sheet.spellcasting.find((s) => s.classIndex === c.classIndex);
    if (!derived) continue;
    const style = CASTER_STYLE[c.classIndex] ?? null;
    const abilityMod = sheet.abilities[derived.ability].modifier;
    casters.push({
      classIndex: c.classIndex,
      name: names.get(c.classIndex) ?? c.classIndex,
      level: c.level,
      style,
      abilityMod,
      dc: derived.dc.value,
      attack: derived.attack.value,
      cantripsKnown: row?.cantripsKnown ?? null,
      spellsKnown: row?.spellsKnown ?? null,
      preparedLimit: preparedLimit({
        classIndex: c.classIndex,
        style,
        classLevel: c.level,
        abilityMod,
      }),
      maxSpellLevel: highest(row?.spellSlots),
    });
  }

  const totals = computeSlots(slotClasses);
  const usedOf = (kind: 'standard' | 'pact', level: number) =>
    aggregate.slotUsage.find((u) => u.kind === kind && u.slotLevel === level)?.used ?? 0;
  const slotState: SlotState = {
    total: totals.standard,
    used: totals.standard.map((_, i) => usedOf('standard', i + 1)),
    pact: totals.pact ? { ...totals.pact, used: usedOf('pact', totals.pact.level) } : null,
  };

  const rows = getSpells(
    db,
    aggregate.spells.filter((s) => !s.spellRef.startsWith('hb:')).map((s) => s.spellRef),
  );
  const byIndex = new Map(rows.map((r) => [r.index, r]));
  const spells: SpellListEntry[] = aggregate.spells
    .map((s) => {
      if (s.spellRef.startsWith('hb:')) {
        const hb = user ? getHomebrew(user, s.spellRef.slice(3)) : undefined;
        if (!hb || hb.kind !== 'spell') return null;
        return {
          id: s.id,
          spellRef: s.spellRef,
          classRef: s.classRef,
          prepared: s.prepared === 1,
          alwaysPrepared: s.alwaysPrepared === 1,
          name: hb.name,
          level: hb.data.level,
          school: hb.data.school || null,
          concentration: hb.data.concentration,
          ritual: hb.data.ritual,
          castingTime: hb.data.castingTime,
          homebrew: true,
        };
      }
      const r = byIndex.get(s.spellRef.replace(/^srd:/, ''));
      if (!r) return null;
      return {
        id: s.id,
        spellRef: s.spellRef,
        classRef: s.classRef,
        prepared: s.prepared === 1,
        alwaysPrepared: s.alwaysPrepared === 1,
        name: r.name,
        level: r.level,
        school: r.school,
        concentration: r.concentration === 1,
        ritual: r.ritual === 1,
        castingTime: r.castingTime,
        homebrew: false,
      };
    })
    .filter((s): s is SpellListEntry => s !== null)
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));

  return {
    totals,
    slotState,
    casters,
    spells,
    concentrationRef: aggregate.character.concentrationSpellRef,
  };
}
