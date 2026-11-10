import {
  initialMonsterFilters,
  initialSimpleFilters,
  initialSpellFilters,
  monsterFilterReducer,
  simpleFilterReducer,
  spellFilterReducer,
  toEquipmentFilter,
  toMagicItemFilter,
  toMonsterFilter,
  toSpellFilter,
} from './filters';

describe('spell filters', () => {
  it('starts empty and maps to an empty repository filter', () => {
    expect(toSpellFilter(initialSpellFilters)).toEqual({});
  });

  it('selects, toggles off when tapped again, and ignores blank queries', () => {
    let s = spellFilterReducer(initialSpellFilters, { type: 'class', value: 'wizard' });
    s = spellFilterReducer(s, { type: 'level', value: 0 });
    s = spellFilterReducer(s, { type: 'school', value: 'evocation' });
    expect(toSpellFilter(s)).toEqual({ classIndex: 'wizard', level: 0, school: 'evocation' });

    s = spellFilterReducer(s, { type: 'class', value: 'wizard' });
    s = spellFilterReducer(s, { type: 'level', value: 0 });
    expect(toSpellFilter(s)).toEqual({ school: 'evocation' });

    s = spellFilterReducer(s, { type: 'query', value: '   ' });
    expect(toSpellFilter(s)).toEqual({ school: 'evocation' });
  });

  it('level 0 (cantrips) is a real filter, not "no filter"', () => {
    const s = spellFilterReducer(initialSpellFilters, { type: 'level', value: 0 });
    expect(toSpellFilter(s)).toEqual({ level: 0 });
  });

  it('toggles flags and resets', () => {
    let s = spellFilterReducer(initialSpellFilters, { type: 'toggle', key: 'concentration' });
    s = spellFilterReducer(s, { type: 'toggle', key: 'ritual' });
    s = spellFilterReducer(s, { type: 'toggle', key: 'srdOnly' });
    expect(toSpellFilter(s)).toEqual({ concentration: true, ritual: true, source: 'srd-5.1' });
    s = spellFilterReducer(s, { type: 'toggle', key: 'ritual' });
    expect(toSpellFilter(s).ritual).toBeUndefined();
    expect(spellFilterReducer(s, { type: 'reset' })).toEqual(initialSpellFilters);
  });
});

describe('monster filters', () => {
  it('maps challenge rating presets to numeric ranges', () => {
    const low = monsterFilterReducer(initialMonsterFilters, { type: 'cr', value: 'low' });
    expect(toMonsterFilter(low)).toEqual({ maxCr: 0.5 });
    const mid = monsterFilterReducer(initialMonsterFilters, { type: 'cr', value: '5-10' });
    expect(toMonsterFilter(mid)).toEqual({ minCr: 5, maxCr: 10 });
    const high = monsterFilterReducer(initialMonsterFilters, { type: 'cr', value: '17+' });
    expect(toMonsterFilter(high)).toEqual({ minCr: 17 });
  });

  it('combines type, query and SRD-only, and toggles selections off', () => {
    let s = monsterFilterReducer(initialMonsterFilters, { type: 'monsterType', value: 'dragon' });
    s = monsterFilterReducer(s, { type: 'query', value: 'red' });
    s = monsterFilterReducer(s, { type: 'toggle', key: 'srdOnly' });
    expect(toMonsterFilter(s)).toEqual({ type: 'dragon', query: 'red', source: 'srd-5.1' });
    s = monsterFilterReducer(s, { type: 'monsterType', value: 'dragon' });
    expect(toMonsterFilter(s).type).toBeUndefined();
    expect(monsterFilterReducer(s, { type: 'reset' })).toEqual(initialMonsterFilters);
  });
});

describe('equipment and magic item filters', () => {
  it('maps the shared option to category or rarity', () => {
    const s = simpleFilterReducer(initialSimpleFilters, { type: 'option', value: 'weapon' });
    expect(toEquipmentFilter(s)).toEqual({ category: 'weapon' });
    const r = simpleFilterReducer(initialSimpleFilters, { type: 'option', value: 'rare' });
    expect(toMagicItemFilter(r)).toEqual({ rarity: 'rare' });
    const off = simpleFilterReducer(r, { type: 'option', value: 'rare' });
    expect(toMagicItemFilter(off)).toEqual({});
  });

  it('applies SRD-only to magic items', () => {
    const s = simpleFilterReducer(initialSimpleFilters, { type: 'toggle', key: 'srdOnly' });
    expect(toMagicItemFilter(s)).toEqual({ source: 'srd-5.1' });
  });
});
