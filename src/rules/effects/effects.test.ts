/** @jest-environment node */
import fs from 'fs';
import path from 'path';

import { armorClass } from '../armor-class';
import { checkBonus } from '../skills';
import type { AbilityKey } from '@/domain/enums';

import { applyModifiers, fromRow, modifiersFor, type Modifier } from '../modifiers';
import { derived } from '../types';
import { resolveEffects } from './apply';
import { EFFECT_INDEXES, hasEffect, type EffectContext } from './registry';

const mods = (cha = 0): Record<AbilityKey, number> => ({
  str: 0,
  dex: 0,
  con: 0,
  int: 0,
  wis: 0,
  cha,
});
const ctx = (over: Partial<EffectContext> = {}): EffectContext => ({
  armored: false,
  heavyArmor: false,
  shield: false,
  level: 5,
  proficiencyBonus: 3,
  abilityMods: mods(),
  classSpecific: {},
  ...over,
});

describe('registry', () => {
  it('only lists indexes that exist in the vendored SRD data', () => {
    const base = path.join(__dirname, '..', '..', '..', 'data', '5e-database');
    const read = (f: string) =>
      (JSON.parse(fs.readFileSync(path.join(base, f), 'utf8')) as { index: string }[]).map(
        (x) => x.index,
      );
    const known = new Set([...read('5e-SRD-Features.json'), ...read('5e-SRD-Traits.json')]);
    const missing = EFFECT_INDEXES.filter((i) => !known.has(i));
    expect(missing).toEqual([]);
  });

  it('knows its effects', () => {
    expect(hasEffect('dwarven-toughness')).toBe(true);
    expect(hasEffect('darkvision')).toBe(false);
  });
});

describe('resolveEffects', () => {
  it('Defense gives +1 AC only while wearing armor', () => {
    expect(
      resolveEffects(['fighter-fighting-style-defense'], ctx({ armored: false })).modifiers,
    ).toEqual([]);
    const armored = resolveEffects(['fighter-fighting-style-defense'], ctx({ armored: true }));
    expect(armored.modifiers).toEqual([
      { target: 'ac', op: 'add', value: 1, label: 'Fighting Style: Defense' },
    ]);
    // ...and it changes the computed AC through the normal pipeline.
    const chain = {
      name: 'Chain Mail',
      category: 'Heavy',
      base: 16,
      dexBonus: false,
      maxBonus: null,
    };
    const ac = applyModifiers(
      armorClass({ dexMod: 0, conMod: 0, wisMod: 0, armor: chain }),
      armored.modifiers,
    );
    expect(ac.value).toBe(17);
  });

  it('paladin and ranger Defense slugs behave the same, and duplicates apply once', () => {
    const r = resolveEffects(
      ['fighting-style-defense', 'fighter-fighting-style-defense', 'fighting-style-defense'],
      ctx({ armored: true }),
    );
    expect(r.modifiers).toHaveLength(1);
    expect(r.applied).toEqual(['fighting-style-defense', 'fighter-fighting-style-defense']);
  });

  it('Dwarven Toughness and Draconic Resilience add HP per level', () => {
    const r = resolveEffects(['dwarven-toughness', 'draconic-resilience'], ctx());
    expect(r.hpPerLevel).toEqual([
      { label: 'Dwarven Toughness', value: 1 },
      { label: 'Draconic Resilience', value: 1, classIndex: 'sorcerer' },
    ]);
    expect(r.unarmored).toEqual(['draconic']);
  });

  it('collects Unarmored Defense formulas', () => {
    expect(resolveEffects(['barbarian-unarmored-defense'], ctx()).unarmored).toEqual(['barbarian']);
    expect(resolveEffects(['monk-unarmored-defense'], ctx()).unarmored).toEqual(['monk']);
  });

  it('Jack of All Trades halves proficiency (rounded down) only for non-proficient checks', () => {
    const r = resolveEffects(['jack-of-all-trades'], ctx());
    expect(r.jackOfAllTrades).toBe(true);
    const base = {
      ability: 'int' as const,
      abilityMod: 0,
      proficiencyBonus: 3,
      halfProficiency: r.jackOfAllTrades,
    };
    expect(checkBonus({ ...base, level: 'none' }).value).toBe(1);
    expect(checkBonus({ ...base, level: 'proficient' }).value).toBe(3);
    expect(checkBonus({ ...base, level: 'expertise' }).value).toBe(6);
  });

  it('flags Remarkable Athlete', () => {
    expect(resolveEffects(['remarkable-athlete'], ctx()).remarkableAthlete).toBe(true);
  });

  it('Fast Movement is lost in heavy armor', () => {
    expect(resolveEffects(['fast-movement'], ctx()).modifiers[0]).toMatchObject({
      target: 'speed',
      value: 10,
    });
    expect(
      resolveEffects(['fast-movement'], ctx({ heavyArmor: true, armored: true })).modifiers,
    ).toEqual([]);
  });

  it('Unarmored Movement needs no armor and no shield, and uses the class table value', () => {
    const monk = { monk: { unarmored_movement: 15 } };
    expect(
      resolveEffects(['unarmored-movement-2'], ctx({ classSpecific: monk })).modifiers[0],
    ).toMatchObject({ value: 15 });
    expect(
      resolveEffects(['unarmored-movement-1'], ctx({ classSpecific: monk, shield: true }))
        .modifiers,
    ).toEqual([]);
    expect(
      resolveEffects(['unarmored-movement-1'], ctx({ classSpecific: monk, armored: true }))
        .modifiers,
    ).toEqual([]);
    expect(resolveEffects(['unarmored-movement-1'], ctx({ classSpecific: {} })).modifiers).toEqual(
      [],
    );
  });

  it('Aura of Protection adds Charisma (at least +1) to all saves', () => {
    expect(
      resolveEffects(['aura-of-protection'], ctx({ abilityMods: mods(4) })).modifiers[0],
    ).toMatchObject({
      target: 'save:all',
      value: 4,
    });
    expect(
      resolveEffects(['aura-of-protection'], ctx({ abilityMods: mods(-1) })).modifiers[0]?.value,
    ).toBe(1);
  });

  it('fighting styles that add attack or damage keep a note about when they apply', () => {
    const r = resolveEffects(
      ['fighter-fighting-style-archery', 'fighter-fighting-style-dueling'],
      ctx(),
    );
    expect(r.modifiers.map((m) => [m.target, m.value])).toEqual([
      ['attack', 2],
      ['damage', 2],
    ]);
    expect(r.modifiers.every((m) => m.note)).toBe(true);
  });

  it('ignores unknown (text-only) features', () => {
    const r = resolveEffects(['darkvision', 'rage'], ctx());
    expect(r.applied).toEqual([]);
    expect(r.modifiers).toEqual([]);
  });
});

describe('applyModifiers', () => {
  const base = derived([{ label: 'Base', value: 10 }]);
  const m = (over: Partial<Modifier>): Modifier => ({
    target: 'ac',
    op: 'add',
    value: 1,
    label: 'X',
    ...over,
  });

  it('returns the base unchanged without modifiers', () => {
    expect(applyModifiers(base, [])).toEqual(base);
  });

  it('applies in order: set, then add, then min', () => {
    const r = applyModifiers(base, [
      m({ op: 'add', value: 2, label: 'Shield spell' }),
      m({ op: 'set', value: 13, label: 'Mage Armor' }),
      m({ op: 'min', value: 20, label: 'Floor' }),
    ]);
    // set 13 replaces the base, add +2 -> 15, floor 20 lifts it to 20
    expect(r.value).toBe(20);
    expect(r.breakdown).toEqual([
      { label: 'Mage Armor', value: 13 },
      { label: 'Shield spell', value: 2 },
      { label: 'Floor (minimum 20)', value: 5 },
    ]);
  });

  it('highest set wins and a lower set can replace a higher base', () => {
    const r = applyModifiers(base, [
      m({ op: 'set', value: 12, label: 'A' }),
      m({ op: 'set', value: 14, label: 'B' }),
    ]);
    expect(r.value).toBe(14);
    expect(r.breakdown).toEqual([{ label: 'B', value: 14 }]);
  });

  it('sums every add and keeps notes in the label', () => {
    const r = applyModifiers(base, [
      m({ value: 1, label: 'Ring' }),
      m({ value: 2, label: 'Cloak', note: 'sometimes' }),
    ]);
    expect(r.value).toBe(13);
    expect(r.breakdown.map((b) => b.label)).toEqual(['Base', 'Ring', 'Cloak (sometimes)']);
  });

  it('a floor only applies when the value is below it, and the highest floor wins', () => {
    expect(applyModifiers(base, [m({ op: 'min', value: 8, label: 'Floor' })]).value).toBe(10);
    expect(
      applyModifiers(base, [
        m({ op: 'min', value: 12, label: 'A' }),
        m({ op: 'min', value: 15, label: 'B' }),
      ]).value,
    ).toBe(15);
  });

  it('skips inactive modifiers', () => {
    expect(applyModifiers(base, [m({ value: 5, active: false })]).value).toBe(10);
  });
});

describe('modifier rows', () => {
  it('maps stored rows and filters by target', () => {
    const rows = [
      { target: 'ac', op: 'add' as const, value: 1, sourceLabel: 'Ring of Protection', active: 1 },
      { target: 'ac', op: 'add' as const, value: 2, sourceLabel: '', active: 0 },
      {
        target: 'save:dex',
        op: 'add' as const,
        value: 1,
        sourceLabel: 'Ring of Protection',
        active: 1,
      },
    ].map(fromRow);
    expect(rows[1]).toMatchObject({ label: 'Modifier', active: false });
    expect(modifiersFor(rows, 'ac')).toHaveLength(1);
    expect(modifiersFor(rows, 'ac', 'save:dex')).toHaveLength(2);
    expect(modifiersFor(rows, 'speed')).toEqual([]);
  });
});
