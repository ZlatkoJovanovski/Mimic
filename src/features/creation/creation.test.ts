/** @jest-environment node */
import { getAggregate } from '@/db/user/repos/characters';
import { characters } from '@/db/user/schema';
import { contentIndex, snapshotFromAggregate } from '@/features/sheet/snapshot';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { deriveCharacter } from '@/rules/character/derive';
import { STANDARD_ARRAY } from '@/rules/point-buy';
import {
  abilityPriority,
  averageStartingGold,
  CLASS_ABILITY_PRIORITY,
  needsSubclassAtLevel1,
  quickAbilities,
} from '@/rules/quick-build';
import { level1SpellPicks } from '@/rules/spell-limits';
import { createTestUserDb } from '@/test/db';
import { createTestSrdDb } from '@/test/srd-db';

import { quickFill } from './auto-fill';
import { autoPick, choiceComplete, incompleteChoices, pickedRefs, togglePick } from './choices';
import { buildNewCharacter, commitDraft, DraftInvalidError, startingItems } from './commit';
import { emptyDraft, type CreationDraft } from './draft';
import { armorCategoryLookup, loadClassCreationData, loadRaceCreationData } from './load-data';
import { draftIssues } from './schema';

const { db: srd, close } = createTestSrdDb();
afterAll(close);

const choice = (choose: number, refs: string[]) => ({
  id: 'x',
  choose,
  options: refs.map((r) => ({ ref: r, label: r })),
});

describe('rules: quick build', () => {
  it('places the standard array for every class, using each score once', () => {
    for (const cls of Object.keys(CLASS_ABILITY_PRIORITY)) {
      const scores = quickAbilities(cls);
      expect(Object.values(scores).sort((a, b) => b - a)).toEqual([...STANDARD_ARRAY]);
    }
    expect(quickAbilities('wizard')).toMatchObject({ int: 15, con: 14, dex: 13 });
    expect(quickAbilities('fighter')).toMatchObject({ str: 15, con: 14, dex: 13 });
    expect(abilityPriority('unknown-class')).toHaveLength(6);
  });

  it('knows which classes pick a subclass at level 1', () => {
    expect(['cleric', 'sorcerer', 'warlock'].every(needsSubclassAtLevel1)).toBe(true);
    expect(needsSubclassAtLevel1('wizard')).toBe(false);
  });

  it('computes average starting gold', () => {
    expect(averageStartingGold('fighter')).toBe(125); // 5d4 x 10
    expect(averageStartingGold('monk')).toBe(12); // 5d4
    expect(averageStartingGold('nope')).toBe(0);
  });

  it('sets level 1 spell picks by caster style', () => {
    const base = { slots: 2, abilityMod: 3 };
    expect(
      level1SpellPicks({ ...base, classIndex: 'sorcerer', cantripsKnown: 4, spellsKnown: 2 }),
    ).toEqual({ style: 'known', cantrips: 4, spells: 2 });
    expect(
      level1SpellPicks({ ...base, classIndex: 'cleric', cantripsKnown: 3, spellsKnown: null }),
    ).toEqual({ style: 'prepared', cantrips: 3, spells: 4 });
    expect(
      level1SpellPicks({
        ...base,
        abilityMod: -1,
        classIndex: 'druid',
        cantripsKnown: 2,
        spellsKnown: null,
      }).spells,
    ).toBe(1);
    expect(
      level1SpellPicks({ ...base, classIndex: 'wizard', cantripsKnown: 3, spellsKnown: null }),
    ).toEqual({ style: 'spellbook', cantrips: 3, spells: 6 });
    expect(
      level1SpellPicks({
        ...base,
        slots: 0,
        classIndex: 'paladin',
        cantripsKnown: 0,
        spellsKnown: null,
      }),
    ).toEqual({ style: 'prepared', cantrips: 0, spells: 0 });
    expect(
      level1SpellPicks({ ...base, classIndex: 'fighter', cantripsKnown: 0, spellsKnown: null })
        .style,
    ).toBeNull();
  });
});

describe('choice helpers', () => {
  it('requires exactly N distinct valid options', () => {
    const c = choice(2, ['a', 'b', 'c']);
    expect(choiceComplete(c, ['a', 'b'])).toBe(true);
    expect(choiceComplete(c, ['a'])).toBe(false);
    expect(choiceComplete(c, ['a', 'a'])).toBe(false);
    expect(choiceComplete(c, ['a', 'z'])).toBe(false);
    expect(choiceComplete(c, undefined)).toBe(false);
  });

  it('toggles picks up to the limit', () => {
    const two = choice(2, ['a', 'b', 'c']);
    expect(togglePick(two, [], 'a')).toEqual(['a']);
    expect(togglePick(two, ['a'], 'b')).toEqual(['a', 'b']);
    expect(togglePick(two, ['a', 'b'], 'c')).toEqual(['a', 'b']); // at the limit
    expect(togglePick(two, ['a', 'b'], 'a')).toEqual(['b']);
    expect(togglePick(two, ['a'], 'zzz')).toEqual(['a']);
    const one = choice(1, ['a', 'b']);
    expect(togglePick(one, ['a'], 'b')).toEqual(['b']);
    expect(togglePick(one, ['a'], 'a')).toEqual([]);
  });

  it('auto-picks free options, preferring a given order', () => {
    const c = choice(2, ['a', 'b', 'c', 'd']);
    expect(autoPick(c)).toEqual(['a', 'b']);
    expect(autoPick(c, new Set(['a']))).toEqual(['b', 'c']);
    expect(autoPick(c, new Set(), ['d', 'c'])).toEqual(['d', 'c']);
    expect(autoPick(c, new Set(['a', 'b', 'c']))).toEqual(['d']);
  });

  it('collects picked refs and unfinished prompts', () => {
    expect([...pickedRefs({ p: ['a'], q: ['b', 'c'] }, ['p', 'q'])]).toEqual(['a', 'b', 'c']);
    const c = { ...choice(1, ['a']), id: 'p' };
    expect(incompleteChoices([c], {})).toHaveLength(1);
    expect(incompleteChoices([c], { p: ['a'] })).toHaveLength(0);
  });
});

describe('loading creation data from the SRD', () => {
  it('loads the fighter with its skill, style and equipment prompts', () => {
    const f = loadClassCreationData(srd, 'fighter')!;
    expect(f).toMatchObject({ hitDie: 10, spellcastingAbility: null, cantripsKnown: 0, slots: 0 });
    expect(f.proficiencyChoices[0]?.choose).toBe(2);
    expect(
      f.featureChoices.some((c) =>
        c.options.some((o) => o.ref === 'fighter-fighting-style-defense'),
      ),
    ).toBe(true);
    expect(f.equipmentChoices.length).toBeGreaterThanOrEqual(3);
    expect(f.level1Subclasses).toEqual([]);
  });

  it('loads casters with their level 1 numbers and level 1 subclasses', () => {
    const wizard = loadClassCreationData(srd, 'wizard')!;
    expect(wizard).toMatchObject({ cantripsKnown: 3, slots: 2, spellcastingAbility: 'int' });
    const cleric = loadClassCreationData(srd, 'cleric')!;
    expect(cleric.level1Subclasses.map((s) => s.index)).toEqual(['life']);
    expect(loadClassCreationData(srd, 'sorcerer')!.level1Subclasses.map((s) => s.name)).toEqual([
      'Draconic',
    ]);
    expect(loadClassCreationData(srd, 'warlock')!.spellsKnown).toBe(2);
    expect(loadClassCreationData(srd, 'nope')).toBeNull();
  });

  it('loads races with subraces and choices', () => {
    expect(loadRaceCreationData(srd, 'dwarf')!.subraces.map((s) => s.index)).toEqual([
      'hill-dwarf',
    ]);
    const halfElf = loadRaceCreationData(srd, 'half-elf')!;
    expect(halfElf.abilityBonusChoice?.choose).toBe(2);
    expect(halfElf.languageChoice).not.toBeNull();
    expect(loadRaceCreationData(srd, 'human')!.subraces).toEqual([]);
    expect(loadRaceCreationData(srd, 'nope')).toBeNull();
  });

  it('finds armor categories', () => {
    const cat = armorCategoryLookup(srd);
    expect(cat('chain-mail')).toBe('Heavy');
    expect(cat('shield')).toBe('Shield');
    expect(cat('longsword')).toBeUndefined();
  });
});

function quickDraft(
  classIndex: string,
  raceIndex: string,
): { draft: CreationDraft; ctx: Parameters<typeof commitDraft>[3] } {
  const cls = loadClassCreationData(srd, classIndex)!;
  const race = loadRaceCreationData(srd, raceIndex)!;
  const base: CreationDraft = {
    ...emptyDraft(),
    name: 'Tester',
    raceRef: `srd:${raceIndex}`,
    classRef: `srd:${classIndex}`,
  };
  return {
    draft: quickFill(base, cls, race),
    ctx: { cls, race, armorCategory: armorCategoryLookup(srd) },
  };
}

describe('quickFill', () => {
  it('fills abilities, skills, style and equipment for a fighter', () => {
    const { draft } = quickDraft('fighter', 'human');
    expect(draft.abilityMethod).toBe('standard-array');
    expect(draft.abilities).toMatchObject({ str: 15, con: 14, dex: 13 });
    const skillIds = Object.keys(draft.choices).filter((k) => k.includes(':proficiencies:'));
    expect(skillIds).toHaveLength(1);
    expect(draft.choices[skillIds[0]!]).toHaveLength(2);
    expect(draft.choices['feature:fighter-fighting-style:subfeature_options']).toHaveLength(1);
  });

  it('puts racial ability picks on the class priorities (half-elf wizard: Int and Con)', () => {
    const { draft } = quickDraft('wizard', 'half-elf');
    const picks = draft.choices['race:half-elf:ability']!;
    expect(picks).toEqual(['int', 'con']);
  });

  it('chooses a subrace and a level 1 subclass when the rules require one', () => {
    expect(quickDraft('fighter', 'dwarf').draft.subraceRef).toBe('srd:hill-dwarf');
    expect(quickDraft('cleric', 'human').draft.subclassRef).toBe('srd:life');
    expect(quickDraft('wizard', 'human').draft.subclassRef).toBeNull();
  });
});

describe('draftIssues', () => {
  it('reports what is missing, by step', () => {
    const cls = loadClassCreationData(srd, 'wizard')!;
    const race = loadRaceCreationData(srd, 'dwarf')!;
    const issues = draftIssues(emptyDraft(), { cls, race });
    const steps = new Set(issues.map((i) => i.step));
    expect(steps).toEqual(new Set(['basics', 'race', 'class', 'abilities', 'skills', 'spells']));
    expect(issues.find((i) => i.step === 'basics')?.message).toBe('Name is required');
  });

  it('requires a subrace when the race has one and a background in guided mode', () => {
    const cls = loadClassCreationData(srd, 'fighter')!;
    const race = loadRaceCreationData(srd, 'dwarf')!;
    const { draft } = quickDraft('fighter', 'dwarf');
    expect(
      draftIssues({ ...draft, subraceRef: null }, { cls, race }).map((i) => i.message),
    ).toContain('Choose a subrace');
    expect(draftIssues(draft, { cls, race })).toEqual([]);
    const guided = draftIssues({ ...draft, mode: 'guided' }, { cls, race });
    expect(guided.map((i) => i.step)).toEqual(['background']);
  });

  it('validates the chosen ability method', () => {
    const cls = loadClassCreationData(srd, 'fighter')!;
    const race = loadRaceCreationData(srd, 'human')!;
    const { draft } = quickDraft('fighter', 'human');
    const bad = (d: Partial<CreationDraft>) =>
      draftIssues({ ...draft, ...d }, { cls, race }).filter((i) => i.step === 'abilities');
    // The standard array costs exactly 27 points, so it is also a valid point-buy set.
    expect(bad({ abilityMethod: 'point-buy' })).toEqual([]);
    expect(
      bad({
        abilityMethod: 'point-buy',
        abilities: { str: 15, dex: 15, con: 15, int: 15, wis: 8, cha: 8 },
      }),
    ).not.toEqual([]);
    expect(bad({ abilityMethod: 'standard-array' })).toEqual([]);
    expect(
      bad({ abilityMethod: 'standard-array', abilities: { ...draft.abilities, str: 16 } }),
    ).not.toEqual([]);
    expect(bad({ abilityMethod: 'roll', abilities: { ...draft.abilities, str: 19 } })).not.toEqual(
      [],
    );
    expect(
      bad({
        abilityMethod: 'roll',
        abilities: { str: 14, dex: 12, con: 13, int: 9, wis: 10, cha: 11 },
      }),
    ).toEqual([]);
    expect(
      bad({ abilityMethod: 'manual', abilities: { ...draft.abilities, str: 31 } }),
    ).not.toEqual([]);
    expect(
      bad({
        abilityMethod: 'point-buy',
        abilities: { str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 },
      }),
    ).toEqual([]);
  });

  it('accepts a custom background', () => {
    const cls = loadClassCreationData(srd, 'fighter')!;
    const race = loadRaceCreationData(srd, 'human')!;
    const { draft } = quickDraft('fighter', 'human');
    const custom = {
      name: 'Sailor',
      skills: ['athletics', 'perception'],
      tools: [],
      languages: [],
      feature: 'Ship passage',
    };
    expect(
      draftIssues({ ...draft, mode: 'guided', customBackground: custom }, { cls, race }),
    ).toEqual([]);
    expect(
      draftIssues(
        { ...draft, mode: 'guided', customBackground: { ...custom, skills: ['a', 'b', 'c'] } },
        { cls, race },
      ).length,
    ).toBe(1);
  });
});

describe('starting equipment', () => {
  it('merges fixed items with the chosen options and skips "choose later" categories', () => {
    const { draft, ctx } = quickDraft('fighter', 'human');
    const items = startingItems(draft, ctx.cls);
    const refs = items.map((i) => i.ref);
    expect(refs).toContain('chain-mail'); // first option of the first prompt
    expect(refs.some((r) => r.startsWith('category:'))).toBe(false);
    expect(new Set(refs).size).toBe(refs.length);
  });

  it('gold mode and later mode give no items', () => {
    const { draft, ctx } = quickDraft('fighter', 'human');
    expect(startingItems({ ...draft, equipment: { mode: 'gold', gold: 100 } }, ctx.cls)).toEqual(
      [],
    );
    expect(startingItems({ ...draft, equipment: { mode: 'later', gold: 0 } }, ctx.cls)).toEqual([]);
    expect(
      buildNewCharacter({ ...draft, equipment: { mode: 'gold', gold: 100 } }, ctx).currency,
    ).toEqual({ gp: 100 });
  });
});

describe('commitDraft', () => {
  it('saves a Quick-mode fighter that matches the rules engine', () => {
    const t = createTestUserDb();
    const { draft, ctx } = quickDraft('fighter', 'human');
    const id = commitDraft(t.db, srd, draft, ctx);
    const agg = getAggregate(t.db, id)!;

    expect(agg.character).toMatchObject({
      name: 'Tester',
      raceRef: 'srd:human',
      str: 15,
      con: 14,
      hpCurrent: 12,
    });
    expect(agg.classes).toHaveLength(1);
    expect(agg.classes[0]).toMatchObject({ classRef: 'srd:fighter', level: 1, ordinal: 0 });
    expect(agg.proficiencies.filter((p) => p.kind === 'skill')).toHaveLength(2);
    expect(agg.choices.length).toBeGreaterThan(3);
    const chain = agg.inventory.find((i) => i.itemRef === 'srd:chain-mail');
    expect(chain?.equipped).toBe(1);

    // Round trip: the stored character derives to the same HP that was saved.
    const snap = snapshotFromAggregate(agg, { encumbranceVariant: 'standard', coinWeight: false });
    const sheet = deriveCharacter(snap, loadRulesLookups(srd, snap));
    expect(sheet.hp.max.value).toBe(agg.character.hpCurrent);
    expect(sheet.warnings).toEqual([]);
    expect(sheet.armorClass.value).toBeGreaterThanOrEqual(16);
  });

  it('saves a caster with cantrips and spells as known spells', () => {
    const t = createTestUserDb();
    const { draft, ctx } = quickDraft('wizard', 'high-elf'.replace('high-elf', 'human'));
    const withSpells = {
      ...draft,
      cantrips: ['srd:fire-bolt', 'srd:light', 'srd:mage-hand'],
      spells: ['srd:magic-missile'],
    };
    const id = commitDraft(t.db, srd, withSpells, ctx);
    const agg = getAggregate(t.db, id)!;
    expect(agg.spells.map((s) => s.spellRef).sort()).toEqual([
      'srd:fire-bolt',
      'srd:light',
      'srd:mage-hand',
      'srd:magic-missile',
    ]);
    expect(agg.spells.every((s) => s.classRef === 'srd:wizard' && s.prepared === 1)).toBe(true);
    // Starting HP for a d6 class with Con 14 (+2) plus the human +1: 6 + 2
    expect(agg.character.hpCurrent).toBe(8);
  });

  it('refuses an incomplete draft and saves nothing', () => {
    const t = createTestUserDb();
    const { ctx } = quickDraft('fighter', 'human');
    expect(() => commitDraft(t.db, srd, emptyDraft(), ctx)).toThrow(DraftInvalidError);
    expect(t.db.select().from(characters).all()).toHaveLength(0);
  });

  it('saves a Guided cleric with an SRD background, languages and prepared spells', () => {
    const t = createTestUserDb();
    const { draft, ctx } = quickDraft('cleric', 'human');
    const guided: CreationDraft = {
      ...draft,
      mode: 'guided',
      backgroundRef: 'srd:acolyte',
      choices: { ...draft.choices, 'background:acolyte:language': ['elvish', 'dwarvish'] },
      cantrips: ['srd:light', 'srd:sacred-flame', 'srd:guidance'],
      spells: ['srd:bless', 'srd:cure-wounds'],
    };
    expect(draftIssues(guided, { cls: ctx.cls, race: ctx.race })).toEqual([]);

    const id = commitDraft(t.db, srd, guided, ctx);
    const agg = getAggregate(t.db, id)!;
    expect(agg.character.backgroundRef).toBe('srd:acolyte');
    expect(
      agg.proficiencies
        .filter((p) => p.kind === 'language' && p.source === 'background')
        .map((p) => p.ref)
        .sort(),
    ).toEqual(['dwarvish', 'elvish']);
    expect(agg.classes[0]?.subclassRef).toBe('srd:life');
    expect(agg.spells).toHaveLength(5);

    const snap = snapshotFromAggregate(agg, { encumbranceVariant: 'standard', coinWeight: false });
    const sheet = deriveCharacter(snap, loadRulesLookups(srd, snap));
    // Acolyte grants Insight and Religion; the cleric picks two more from the class list.
    expect(sheet.skills.insight!.level).toBe('proficient');
    expect(sheet.skills.religion!.level).toBe('proficient');
    expect(sheet.proficiencies.languages).toEqual(expect.arrayContaining(['elvish', 'dwarvish']));
    expect(sheet.spellcasting[0]).toMatchObject({ classIndex: 'cleric', ability: 'wis' });
  });

  it('saves a custom background and starting gold instead of gear', () => {
    const t = createTestUserDb();
    const { draft, ctx } = quickDraft('fighter', 'human');
    const guided: CreationDraft = {
      ...draft,
      mode: 'guided',
      backgroundRef: null,
      customBackground: {
        name: 'Sailor',
        skills: ['athletics', 'perception'],
        tools: ["navigator's tools"],
        languages: ['elvish'],
        feature: 'Ship passage',
      },
      equipment: { mode: 'gold', gold: 125 },
    };
    // The class's own skill picks must not repeat the background's skills; quickFill avoided none, so pick other skills.
    const skillId = Object.keys(guided.choices).find((k) => k.includes(':proficiencies:'))!;
    guided.choices[skillId] = ['skill-acrobatics', 'skill-history'];
    expect(draftIssues(guided, { cls: ctx.cls, race: ctx.race })).toEqual([]);

    const id = commitDraft(t.db, srd, guided, ctx);
    const agg = getAggregate(t.db, id)!;
    expect(agg.character).toMatchObject({ gp: 125, backgroundRef: null });
    expect(agg.character.customBackground).toMatchObject({
      name: 'Sailor',
      skills: ['athletics', 'perception'],
    });
    expect(agg.inventory).toEqual([]);
    const snap = snapshotFromAggregate(agg, { encumbranceVariant: 'standard', coinWeight: false });
    const sheet = deriveCharacter(snap, loadRulesLookups(srd, snap));
    expect(sheet.skills.athletics!.level).toBe('proficient');
    expect(sheet.skills.acrobatics!.level).toBe('proficient');
    expect(sheet.proficiencies.tools).toContain("navigator's tools");
  });

  it('stores language and racial ability choices for a half-elf', () => {
    const t = createTestUserDb();
    const { draft, ctx } = quickDraft('rogue', 'half-elf');
    const id = commitDraft(t.db, srd, draft, ctx);
    const agg = getAggregate(t.db, id)!;
    expect(agg.proficiencies.some((p) => p.kind === 'language' && p.source === 'race')).toBe(true);
    const snap = snapshotFromAggregate(agg, { encumbranceVariant: 'standard', coinWeight: false });
    expect(contentIndex(agg.character.raceRef)).toBe('half-elf');
    const sheet = deriveCharacter(snap, loadRulesLookups(srd, snap));
    // Rogue priorities: dex 15, con 14, int 13. Half-elf: Cha +2, and +1 to dex and con.
    expect(sheet.abilities.dex.score.value).toBe(16);
    expect(sheet.abilities.con.score.value).toBe(15);
    expect(sheet.abilities.cha.score.value).toBe(12 + 2);
  });
});
