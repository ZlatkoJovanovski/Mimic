/** @jest-environment node */
import fs from 'fs';
import path from 'path';

import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { createTestSrdDb } from '@/test/srd-db';

import { deriveCharacter } from './derive';
import { emptyLookups, type CharacterSnapshot, type DerivedSheet } from './types';

const { db, close } = createTestSrdDb();
afterAll(close);

const goldenDir = path.join(__dirname, '..', '..', 'test', 'fixtures', 'golden');

/** Every number a player cares about, flattened so the whole sheet is compared. */
function summarize(sheet: DerivedSheet) {
  return {
    totalLevel: sheet.totalLevel,
    pb: sheet.proficiencyBonus.value,
    abilities: Object.fromEntries(
      Object.entries(sheet.abilities).map(([k, a]) => [k, [a.score.value, a.modifier]]),
    ),
    saves: Object.fromEntries(Object.entries(sheet.saves).map(([k, v]) => [k, v.value])),
    skills: Object.fromEntries(Object.entries(sheet.skills).map(([k, v]) => [k, v.value])),
    initiative: sheet.initiative.value,
    passivePerception: sheet.passivePerception,
    ac: sheet.armorClass.value,
    speed: sheet.speed.value,
    hp: sheet.hp.max.value,
    hitDice: sheet.hitDice.map((h) => [h.die, h.count]),
    spellcasting: sheet.spellcasting.map((c) => [c.classIndex, c.dc.value, c.attack.value]),
    encumbrance: sheet.encumbrance.status,
  };
}

const load = (name: string) =>
  JSON.parse(fs.readFileSync(path.join(goldenDir, `${name}.json`), 'utf8')) as {
    snapshot: CharacterSnapshot;
    expected: ReturnType<typeof summarize>;
  };

const names = fs
  .readdirSync(goldenDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.replace('.json', ''));

describe('golden characters (hand-checked)', () => {
  it('has at least ten', () => expect(names.length).toBeGreaterThanOrEqual(10));

  it.each(names)('%s', (name) => {
    const { snapshot, expected } = load(name);
    const sheet = deriveCharacter(snapshot, loadRulesLookups(db, snapshot));
    expect(sheet.warnings).toEqual([]);
    expect(summarize(sheet)).toEqual(expected);
  });

  it('is deterministic: the same input gives identical output', () => {
    const { snapshot } = load('fighter-1-human');
    const lookups = loadRulesLookups(db, snapshot);
    expect(deriveCharacter(snapshot, lookups)).toEqual(deriveCharacter(snapshot, lookups));
  });
});

describe('breakdowns and details', () => {
  const fighter = () => load('fighter-1-human').snapshot;

  it('explains armor class term by term', () => {
    const sheet = deriveCharacter(fighter(), loadRulesLookups(db, fighter()));
    expect(sheet.armorClass.breakdown).toEqual([
      { label: 'Chain Mail', value: 16 },
      { label: 'Shield', value: 2 },
      { label: 'Fighting Style: Defense', value: 1 },
    ]);
    expect(sheet.appliedEffects).toContain('fighter-fighting-style-defense');
  });

  it('explains ability scores and HP', () => {
    const sheet = deriveCharacter(fighter(), loadRulesLookups(db, fighter()));
    expect(sheet.abilities.str.score.breakdown).toEqual([
      { label: 'Base score', value: 15 },
      { label: 'Racial bonus', value: 1 },
    ]);
    expect(sheet.hp.max.breakdown).toEqual([
      { label: 'Level 1 (d10 maximum) and later hit dice', value: 10 },
      { label: 'Constitution modifier x 1', value: 2 },
    ]);
  });

  it('only the first class grants saving throw proficiency', () => {
    const { snapshot } = load('fighter2-wizard1-hill-dwarf');
    const sheet = deriveCharacter(snapshot, loadRulesLookups(db, snapshot));
    expect(sheet.saves.str.proficient).toBe(true);
    expect(sheet.saves.con.proficient).toBe(true);
    expect(sheet.saves.int.proficient).toBe(false);
    expect(sheet.saves.wis.proficient).toBe(false);
  });

  it('applies Dwarven Toughness per level and Hill Dwarf Wisdom', () => {
    const { snapshot } = load('fighter2-wizard1-hill-dwarf');
    const sheet = deriveCharacter(snapshot, loadRulesLookups(db, snapshot));
    expect(sheet.hp.max.breakdown).toContainEqual({ label: 'Dwarven Toughness x 3', value: 3 });
    expect(sheet.abilities.wis.score.breakdown).toContainEqual({ label: 'Racial bonus', value: 1 });
  });

  it('racial skill proficiencies come from traits (Keen Senses, Menacing)', () => {
    const elf = load('wizard-5-high-elf').snapshot;
    expect(deriveCharacter(elf, loadRulesLookups(db, elf)).skills.perception!.level).toBe(
      'proficient',
    );
    const orc = load('barbarian-3-half-orc').snapshot;
    expect(deriveCharacter(orc, loadRulesLookups(db, orc)).skills.intimidation!.level).toBe(
      'proficient',
    );
  });

  it('Barbarian Unarmored Defense keeps working with a shield; the Monk loses it', () => {
    const barb = load('barbarian-3-half-orc').snapshot;
    const barbSheet = deriveCharacter(barb, loadRulesLookups(db, barb));
    expect(barbSheet.armorClass.breakdown.map((b) => b.label)).toEqual([
      'Unarmored Defense (Barbarian)',
      'Dexterity modifier',
      'Constitution modifier',
      'Shield',
    ]);
    const monk = load('monk-5-human').snapshot;
    const withShield = {
      ...monk,
      inventory: [
        {
          itemIndex: 'shield',
          name: 'Shield',
          quantity: 1,
          weightEach: null,
          equipped: true,
          attuned: false,
        },
      ],
    };
    // 10 + Dex 3 + shield 2: the monk formula (Wisdom) no longer applies
    expect(deriveCharacter(withShield, loadRulesLookups(db, withShield)).armorClass.value).toBe(15);
    expect(deriveCharacter(monk, loadRulesLookups(db, monk)).armorClass.breakdown[0]).toEqual({
      label: 'Unarmored Defense (Monk)',
      value: 10,
    });
  });

  it('Unarmored Movement stops when armor is worn', () => {
    const monk = load('monk-5-human').snapshot;
    const armored = {
      ...monk,
      inventory: [
        {
          itemIndex: 'leather-armor',
          name: 'Leather Armor',
          quantity: 1,
          weightEach: null,
          equipped: true,
          attuned: false,
        },
      ],
    };
    expect(deriveCharacter(armored, loadRulesLookups(db, armored)).speed.value).toBe(30);
  });

  it('Primal Champion adds 4 to Strength and Constitution and raises their cap to 24', () => {
    const base = load('barbarian-3-half-orc').snapshot;
    const champion: CharacterSnapshot = {
      ...base,
      abilities: { ...base.abilities, str: 18, con: 18 },
      classes: [{ ...base.classes[0]!, level: 20 }],
    };
    const sheet = deriveCharacter(champion, loadRulesLookups(db, champion));
    expect(sheet.features).toContain('primal-champion');
    // 18 base + 2 racial (half-orc Str) + 4 = 24 (capped); Con 18 + 1 + 4 = 23.
    expect(sheet.abilities.str.score.value).toBe(24);
    expect(sheet.abilities.con.score.value).toBe(23);
    expect(sheet.abilities.dex.score.value).toBeLessThanOrEqual(20);
  });

  it('ability checks are the modifier plus manual bonuses for that ability', () => {
    const base = load('fighter-1-human').snapshot;
    const plain = deriveCharacter(base, loadRulesLookups(db, base));
    expect(plain.abilities.str.check.value).toBe(plain.abilities.str.modifier);
    const boosted: CharacterSnapshot = {
      ...base,
      modifiers: [{ target: 'check:str', op: 'add', value: 2, label: 'Gauntlets' }],
    };
    const sheet = deriveCharacter(boosted, loadRulesLookups(db, boosted));
    expect(sheet.abilities.str.check.value).toBe(plain.abilities.str.modifier + 2);
  });

  describe('armor penalties', () => {
    const wearing = (name: string, itemIndex: string, snapshot: CharacterSnapshot) => ({
      ...snapshot,
      inventory: [
        { itemIndex, name, quantity: 1, weightEach: null, equipped: true, attuned: false },
      ],
    });
    const sheetOf = (s: CharacterSnapshot) => deriveCharacter(s, loadRulesLookups(db, s));

    it('flags armor the character is not proficient with', () => {
      const monk = wearing('Leather Armor', 'leather-armor', load('monk-5-human').snapshot);
      const sheet = sheetOf(monk);
      expect(sheet.armorPenalties.notProficient).toEqual(['Leather Armor']);
      expect(sheet.armorPenalties.spellcastingBlocked).toBe(true);
    });

    it('gives disadvantage on Strength and Dexterity rolls, but not others, without proficiency', () => {
      const sheet = sheetOf(
        wearing('Leather Armor', 'leather-armor', load('monk-5-human').snapshot),
      );
      expect(sheet.skills.athletics!.disadvantage).toBe(true);
      expect(sheet.skills.acrobatics!.disadvantage).toBe(true);
      expect(sheet.skills.arcana!.disadvantage).toBeUndefined();
      expect(sheet.saves.dex.disadvantage).toBe(true);
      expect(sheet.saves.wis.disadvantage).toBeUndefined();
      expect(sheet.abilities.str.disadvantage).toBe(true);
      expect(sheet.abilities.con.disadvantage).toBeUndefined();
      expect(sheet.attacks.every((a) => a.disadvantage === true)).toBe(true);
    });

    it('has no penalty for proficient armor, and Stealth disadvantage comes from the armor', () => {
      const fighter = wearing('Chain Mail', 'chain-mail', load('fighter-1-human').snapshot);
      const sheet = sheetOf(fighter);
      expect(sheet.armorPenalties.notProficient).toEqual([]);
      expect(sheet.armorPenalties.stealthDisadvantage).toBe(true);
      expect(sheet.skills.stealth!.disadvantage).toBe(true);
      expect(sheet.skills.athletics!.disadvantage).toBeUndefined();
    });

    it('has no penalty when nothing is worn', () => {
      const sheet = sheetOf(load('monk-5-human').snapshot);
      expect(sheet.armorPenalties).toEqual({
        notProficient: [],
        stealthDisadvantage: false,
        disadvantage: false,
        spellcastingBlocked: false,
      });
    });
  });

  it('lists proficiencies from the first class, traits and choices', () => {
    const { snapshot } = load('fighter-1-human');
    const p = deriveCharacter(snapshot, loadRulesLookups(db, snapshot)).proficiencies;
    expect(p.armor).toEqual(expect.arrayContaining(['all-armor', 'shields']));
    expect(p.weapons).toEqual(expect.arrayContaining(['simple-weapons', 'martial-weapons']));
    const wiz = load('wizard-5-high-elf').snapshot;
    expect(deriveCharacter(wiz, loadRulesLookups(db, wiz)).proficiencies.weapons).toEqual(
      expect.arrayContaining(['daggers', 'quarterstaffs']),
    );
  });

  it('collects class features by level, including subclass features', () => {
    const { snapshot } = load('barbarian-3-half-orc');
    const features = deriveCharacter(snapshot, loadRulesLookups(db, snapshot)).features;
    expect(features).toEqual(
      expect.arrayContaining([
        'rage',
        'barbarian-unarmored-defense',
        'danger-sense',
        'reckless-attack',
        'frenzy',
      ]),
    );
    expect(features).toEqual(expect.arrayContaining(['darkvision', 'relentless-endurance']));
  });
});

describe('choices, modifiers and edge cases', () => {
  const fighter = () => load('fighter-1-human').snapshot;
  const derive = (s: CharacterSnapshot) => deriveCharacter(s, loadRulesLookups(db, s));

  it('applies racial ability choices (half-elf style) and ASI choices, capped at 20', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      raceIndex: 'half-elf',
      choices: {
        'race:half-elf:ability': ['str', 'dex'],
        'level:fighter:4:asi': { str: 2 },
        'level:fighter:6:asi': { str: 2 },
      },
      abilities: { str: 17, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    };
    const sheet = derive(s);
    // 17 + 1 (choice) + 4 (two ASIs) = 22 -> capped at 20
    expect(sheet.abilities.str.score.value).toBe(20);
    expect(sheet.abilities.str.score.breakdown).toContainEqual({
      label: 'Capped at 20',
      value: -2,
    });
    expect(sheet.abilities.dex.score.value).toBe(11);
    expect(sheet.abilities.cha.score.value).toBe(12); // half-elf +2 Cha
  });

  it('applies manual modifiers with their labels', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      modifiers: [
        { target: 'ac', op: 'add', value: 1, label: 'Ring of Protection', active: true },
        { target: 'save:all', op: 'add', value: 1, label: 'Ring of Protection', active: true },
        { target: 'skill:stealth', op: 'add', value: 2, label: 'Cloak', active: true },
        { target: 'speed', op: 'add', value: 5, label: 'Boots', active: true },
        { target: 'initiative', op: 'add', value: 5, label: 'Alert feat', active: true },
        {
          target: 'ability:int',
          op: 'min',
          value: 19,
          label: 'Headband of Intellect',
          active: true,
        },
        { target: 'hp_max', op: 'add', value: 10, label: 'Tough', active: true },
        { target: 'ac', op: 'add', value: 5, label: 'Switched off', active: false },
      ],
    };
    const sheet = derive(s);
    expect(sheet.armorClass.value).toBe(20);
    expect(sheet.armorClass.breakdown).toContainEqual({ label: 'Ring of Protection', value: 1 });
    expect(sheet.saves.dex.value).toBe(3);
    expect(sheet.skills.stealth!.value).toBe(4);
    expect(sheet.speed.value).toBe(35);
    expect(sheet.initiative.value).toBe(7);
    expect(sheet.abilities.int.score.value).toBe(19);
    expect(sheet.hp.max.value).toBe(22);
  });

  it('supports Jack of All Trades through the bard feature', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      classes: [{ classIndex: 'bard', subclassIndex: null, level: 2, hpRolls: [] }],
      choices: {},
    };
    const sheet = derive(s);
    expect(sheet.appliedEffects).toContain('jack-of-all-trades');
    // Level 2: pb +2, half = +1 on non-proficient checks; Initiative also gets it. Dex 14 -> +2.
    expect(sheet.skills.stealth!.value).toBe(3);
    expect(sheet.initiative.value).toBe(3);
  });

  it('Remarkable Athlete adds half proficiency (rounded up) to physical checks', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      classes: [{ classIndex: 'fighter', subclassIndex: 'champion', level: 7, hpRolls: [] }],
      proficiencies: [],
      choices: {},
    };
    const sheet = derive(s);
    expect(sheet.proficiencyBonus.value).toBe(3);
    expect(sheet.appliedEffects).toContain('remarkable-athlete');
    // Athletics Str +3, not proficient: +2 (ceil(3/2)); Perception Wis +1: no bonus
    expect(sheet.skills.athletics!.value).toBe(5);
    expect(sheet.skills.perception!.value).toBe(1); // Wisdom is not a physical ability
    expect(sheet.initiative.value).toBe(4); // Dex +2, +2
  });

  it('Aura of Protection adds Charisma to every save for a paladin', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      abilities: { str: 15, dex: 10, con: 14, int: 8, wis: 12, cha: 16 },
      raceIndex: null,
      classes: [{ classIndex: 'paladin', subclassIndex: null, level: 6, hpRolls: [] }],
      choices: {},
      proficiencies: [],
      backgroundIndex: null,
    };
    const sheet = derive(s);
    // Paladin saves: wis, cha. pb 3. Wis +1 +3 = 4, +Aura (Cha +3) = 7.
    expect(sheet.saves.wis.value).toBe(7);
    expect(sheet.saves.str.value).toBe(2 + 3); // Str +2, Aura +3
  });

  it('respects a manual HP maximum and rolled hit points', () => {
    const rolled: CharacterSnapshot = {
      ...fighter(),
      classes: [{ classIndex: 'fighter', subclassIndex: null, level: 3, hpRolls: [9, 2] }],
    };
    expect(derive(rolled).hp.max.value).toBe(10 + 2 + (9 + 2) + (2 + 2)); // 27
    const manual = { ...rolled, hp: { current: 5, temp: 3, maxOverride: 50 } };
    const sheet = derive(manual);
    expect(sheet.hp).toMatchObject({ current: 5, temp: 3 });
    expect(sheet.hp.max.value).toBe(50);
  });

  it('applies encumbrance penalties to speed under the variant rule', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      settings: { encumbranceVariant: 'variant', coinWeight: true },
      coins: { cp: 0, sp: 0, ep: 0, gp: 1000, pp: 0 },
      inventory: [
        ...fighter().inventory,
        {
          itemIndex: null,
          name: 'Rocks',
          quantity: 1,
          weightEach: 40,
          equipped: false,
          attuned: false,
        },
      ],
    };
    // Str 16: encumbered above 80 lb, heavily above 160 lb. Chain mail 55 + shield 6 + longsword 3 + rocks 40 + 20 lb of coins = 124 lb
    const sheet = derive(s);
    expect(sheet.encumbrance).toMatchObject({
      carried: 124,
      status: 'encumbered',
      speedPenalty: 10,
    });
    expect(sheet.speed.value).toBe(20);
    expect(sheet.speed.breakdown).toContainEqual({ label: 'Encumbrance', value: -10 });
  });

  it('collects custom proficiencies of every kind and custom background details', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      proficiencies: [
        { kind: 'save', ref: 'wis', level: 'proficient', source: 'custom' },
        { kind: 'skill', ref: 'skill-stealth', level: 'expertise', source: 'custom' },
        { kind: 'armor', ref: 'heavy-armor', level: 'proficient', source: 'custom' },
        { kind: 'weapon', ref: 'longswords', level: 'proficient', source: 'custom' },
        { kind: 'tool', ref: 'smiths-tools', level: 'proficient', source: 'custom' },
        { kind: 'language', ref: 'elvish', level: 'proficient', source: 'custom' },
        { kind: 'instrument', ref: 'lute', level: 'proficient', source: 'custom' },
      ],
      backgroundIndex: null,
      customBackground: {
        name: 'Sailor',
        skills: ['athletics', 'perception'],
        tools: ['navigators-tools'],
        languages: ['common'],
        feature: 'Ship passage',
      },
    };
    const sheet = derive(s);
    expect(sheet.saves.wis.proficient).toBe(true);
    expect(sheet.skills.stealth).toMatchObject({ level: 'expertise', value: 2 + 4 }); // Dex +2, expertise +4
    expect(sheet.skills.perception!.level).toBe('proficient');
    expect(sheet.proficiencies).toMatchObject({
      tools: ['navigators-tools', 'smiths-tools'],
      languages: ['common', 'elvish'],
      instruments: ['lute'],
    });
    expect(sheet.proficiencies.armor).toContain('heavy-armor');
    expect(sheet.proficiencies.weapons).toContain('longswords');
  });

  it('puts class tool proficiencies in the tools list', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      classes: [{ classIndex: 'rogue', subclassIndex: null, level: 1, hpRolls: [] }],
    };
    expect(derive(s).proficiencies.tools).toContain('thieves-tools');
  });

  // --- Regression tests for issues found in the independent rules review ---

  it('Draconic Resilience counts sorcerer levels only (not every character level)', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      raceIndex: null,
      backgroundIndex: null,
      choices: {},
      proficiencies: [],
      inventory: [],
      abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      classes: [
        { classIndex: 'fighter', subclassIndex: null, level: 4, hpRolls: [] },
        { classIndex: 'sorcerer', subclassIndex: 'draconic', level: 1, hpRolls: [] },
      ],
    };
    const sheet = derive(s);
    // Fighter 10 + 3x6, sorcerer 4, Con +0 = 32, plus 1 for one sorcerer level
    expect(sheet.hp.max.value).toBe(33);
    expect(sheet.hp.max.breakdown).toContainEqual({ label: 'Draconic Resilience x 1', value: 1 });
  });

  it('accepts racial ability choices stored as an object', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      raceIndex: 'half-elf',
      abilities: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 },
      choices: { 'race:half-elf:ability': { dex: 1, con: 1 } },
    };
    const sheet = derive(s);
    expect(sheet.abilities.dex.score.value).toBe(15);
    expect(sheet.abilities.con.score.value).toBe(11);
  });

  it('initiative includes bonuses to Dexterity checks', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      modifiers: [{ target: 'check:dex', op: 'add', value: 1, label: 'Gloves', active: true }],
    };
    expect(derive(s).initiative.value).toBe(3);
  });

  it('heavy armor slows a character below its Strength requirement, except dwarves', () => {
    const chain = [
      {
        itemIndex: 'chain-mail',
        name: 'Chain Mail',
        quantity: 1,
        weightEach: null,
        equipped: true,
        attuned: false,
      },
    ];
    const weak: CharacterSnapshot = {
      ...fighter(),
      abilities: { str: 11, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      inventory: chain,
    };
    const human = derive(weak); // Str 12 after the racial bonus, chain mail needs 13
    expect(human.speed.value).toBe(20);
    expect(human.speed.breakdown).toContainEqual({ label: 'Armor needs Strength 13', value: -10 });
    // Strong enough: no penalty.
    expect(derive({ ...weak, abilities: { ...weak.abilities, str: 12 } }).speed.value).toBe(30);
    // A hill dwarf is not slowed (and keeps the dwarf speed of 25).
    expect(derive({ ...weak, raceIndex: 'dwarf', subraceIndex: 'hill-dwarf' }).speed.value).toBe(
      25,
    );
  });

  it('over capacity cuts speed to 5 ft without disadvantage', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      abilities: { str: 8, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      inventory: [
        {
          itemIndex: null,
          name: 'Boulder',
          quantity: 1,
          weightEach: 300,
          equipped: false,
          attuned: false,
        },
      ],
    };
    const sheet = derive(s); // Str 9 -> capacity 135 lb
    expect(sheet.encumbrance).toMatchObject({
      status: 'overloaded',
      disadvantage: false,
      speedLimit: 5,
    });
    expect(sheet.speed.value).toBe(5);
    expect(sheet.speed.breakdown).toContainEqual({
      label: 'Over carrying capacity (5 ft)',
      value: -25,
    });
  });

  it('manual hit point maximum modifiers can add, set and raise a floor', () => {
    const at = (mods: CharacterSnapshot['modifiers']) =>
      derive({ ...fighter(), modifiers: mods }).hp.max.value;
    const m = (op: 'add' | 'set' | 'min', value: number) => [
      { target: 'hp_max', op, value, label: 'Effect', active: true },
    ];
    expect(at(m('add', 5))).toBe(17);
    expect(at(m('set', 50))).toBe(50);
    expect(at(m('min', 30))).toBe(30);
    expect(at(m('min', 5))).toBe(12);
  });

  it('derives weapon attacks for equipped weapons plus an unarmed strike', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      choices: { 'class:fighter:1:fighting-style': ['fighter-fighting-style-dueling'] },
      inventory: [
        {
          itemIndex: 'longsword',
          name: 'Longsword',
          quantity: 1,
          weightEach: null,
          equipped: true,
          attuned: false,
        },
        {
          itemIndex: 'shield',
          name: 'Shield',
          quantity: 1,
          weightEach: null,
          equipped: true,
          attuned: false,
        },
        {
          itemIndex: 'longbow',
          name: 'Longbow',
          quantity: 1,
          weightEach: null,
          equipped: false,
          attuned: false,
        },
      ],
    };
    const sheet = derive(s); // Human fighter: Str 16 (+3), Dex 14 (+2), proficiency +2
    expect(sheet.attacks.map((a) => a.name)).toEqual(['Longsword', 'Unarmed strike']);
    const sword = sheet.attacks[0]!;
    expect(sword.attackBonus.value).toBe(5);
    expect(sword).toMatchObject({
      damageDice: '1d8',
      damageType: 'slashing',
      versatileDice: '1d10',
      proficient: true,
    });
    expect(sword.damageBonus.value).toBe(5); // Str +3, Dueling +2 (one weapon, shield allowed)
    expect(sheet.attacks[1]!.attackBonus.value).toBe(5);
  });

  it('Archery applies to a bow but Dueling does not', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      choices: { 'class:fighter:1:fighting-style': ['fighter-fighting-style-archery'] },
      inventory: [
        {
          itemIndex: 'longbow',
          name: 'Longbow',
          quantity: 1,
          weightEach: null,
          equipped: true,
          attuned: false,
        },
      ],
    };
    const bow = derive(s).attacks[0]!;
    expect(bow).toMatchObject({ ability: 'dex', ranged: true, range: '150/600 ft.' });
    expect(bow.attackBonus.value).toBe(2 + 2 + 2); // Dex +2, proficiency +2, Archery +2
  });

  it('warns about unknown records instead of crashing', () => {
    const s: CharacterSnapshot = {
      ...fighter(),
      raceIndex: 'gone',
      classes: [{ classIndex: 'gone', subclassIndex: null, level: 1, hpRolls: [] }],
    };
    const sheet = deriveCharacter(s, emptyLookups());
    expect(sheet.warnings).toEqual(['Unknown class "gone"', 'Unknown race "gone"']);
    expect(sheet.armorClass.value).toBe(11); // 10 + Dex 13 (+1), no racial bonus without lookups
    expect(sheet.speed.value).toBe(30);
    expect(sheet.totalLevel).toBe(1);
  });

  it('clamps total level to 1-20 and handles an empty class list', () => {
    const none = deriveCharacter({ ...fighter(), classes: [] }, emptyLookups());
    expect(none.totalLevel).toBe(1);
    expect(none.hp.max.value).toBe(1);
    const big = deriveCharacter(
      {
        ...fighter(),
        classes: [{ classIndex: 'fighter', subclassIndex: null, level: 25, hpRolls: [] }],
      },
      emptyLookups(),
    );
    expect(big.totalLevel).toBe(20);
  });
});
