import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

import { SpellsTab } from './components/SpellsTab';
import type { SpellcastingData, SpellListEntry } from './spellcasting-data';

const mockPush = jest.fn();
const mockActions = {
  add: { mutate: jest.fn() },
  remove: { mutate: jest.fn() },
  prepare: { mutate: jest.fn() },
  slotUsed: { mutate: jest.fn() },
  cast: { mutate: jest.fn() },
  endConcentration: { mutate: jest.fn() },
};
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('./hooks/use-spellcasting', () => ({ useSpellActions: () => mockActions }));

const spell = (over: Partial<SpellListEntry>): SpellListEntry => ({
  id: 's1',
  spellRef: 'srd:shield',
  classRef: 'srd:wizard',
  prepared: true,
  alwaysPrepared: false,
  name: 'Shield',
  level: 1,
  school: 'Abjuration',
  concentration: false,
  ritual: false,
  castingTime: '1 reaction',
  homebrew: false,
  ...over,
});

const data = (over: Partial<SpellcastingData> = {}): SpellcastingData => ({
  totals: { standard: [2, 1, 0, 0, 0, 0, 0, 0, 0], pact: null, casterLevel: 3 },
  slotState: {
    total: [2, 1, 0, 0, 0, 0, 0, 0, 0],
    used: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    pact: null,
  },
  casters: [
    {
      classIndex: 'wizard',
      name: 'Wizard',
      level: 3,
      style: 'spellbook',
      abilityMod: 3,
      dc: 13,
      attack: 5,
      cantripsKnown: 3,
      spellsKnown: null,
      preparedLimit: 2,
      maxSpellLevel: 2,
    },
  ],
  spells: [
    spell({ id: 'c1', spellRef: 'srd:fire-bolt', name: 'Fire Bolt', level: 0 }),
    spell({}),
    spell({ id: 's2', spellRef: 'srd:bless', name: 'Bless', concentration: true }),
    spell({ id: 's3', spellRef: 'srd:sleep', name: 'Sleep', prepared: false }),
    spell({ id: 's4', spellRef: 'srd:find-familiar', name: 'Find Familiar', ritual: true }),
  ],
  concentrationRef: null,
  ...over,
});

const props = {
  characterId: 'c1',
  concentrationDC: null,
  onRollConcentrationSave: jest.fn(),
  onConcentrationEnded: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe('Spells tab', () => {
  it('shows the class header, limits and the slot pips', async () => {
    await renderWithTheme(<SpellsTab {...props} data={data()} />);
    expect(screen.getByText('Spell save DC 13 · Spell attack +5')).toBeTruthy();
    expect(screen.getByText('Prepared: 3 of 2')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Level 1 slot 1 of 2, available. Tap to use it.'));
    expect(mockActions.slotUsed.mutate).toHaveBeenCalledWith({
      slot: { kind: 'standard', level: 1 },
      used: 1,
    });
  });

  it('will not cast anything while armor without proficiency is worn', async () => {
    await renderWithTheme(<SpellsTab {...props} data={data()} castingBlocked />);
    await fireEvent.press(screen.getByLabelText('Cast Fire Bolt'));
    expect(
      screen.getByText('You cannot cast spells while wearing armor you are not proficient with.'),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Cast Fire Bolt with the chosen slot')).toBeNull();
    expect(mockActions.cast.mutate).not.toHaveBeenCalled();
  });

  it('gives a used slot back when its pip is tapped', async () => {
    const d = data();
    d.slotState = { ...d.slotState, used: [2, 0, 0, 0, 0, 0, 0, 0, 0] };
    await renderWithTheme(<SpellsTab {...props} data={d} />);
    await fireEvent.press(screen.getByLabelText('Level 1 slot 2 of 2, used. Tap to get it back.'));
    expect(mockActions.slotUsed.mutate).toHaveBeenCalledWith({
      slot: { kind: 'standard', level: 1 },
      used: 1,
    });
  });

  it('casts a cantrip straight away and logs no slot', async () => {
    await renderWithTheme(<SpellsTab {...props} data={data()} />);
    await fireEvent.press(screen.getByLabelText('Cast Fire Bolt'));
    expect(mockActions.cast.mutate).toHaveBeenCalledWith({
      input: expect.objectContaining({ spellRef: 'srd:fire-bolt', slot: null, spellLevel: 0 }),
      currentUsed: 0,
    });
  });

  it('casts a leveled spell with the chosen slot (upcast)', async () => {
    await renderWithTheme(<SpellsTab {...props} data={data()} />);
    await fireEvent.press(screen.getByLabelText('Cast Shield'));
    await fireEvent.press(screen.getByLabelText('Level 2'));
    await fireEvent.press(screen.getByLabelText('Cast Shield with the chosen slot'));
    expect(mockActions.cast.mutate).toHaveBeenCalledWith({
      input: expect.objectContaining({
        spellRef: 'srd:shield',
        spellLevel: 1,
        slot: { kind: 'standard', level: 2 },
      }),
      currentUsed: 0,
    });
  });

  it('defaults to the lowest slot', async () => {
    await renderWithTheme(<SpellsTab {...props} data={data()} />);
    await fireEvent.press(screen.getByLabelText('Cast Shield'));
    await fireEvent.press(screen.getByLabelText('Cast Shield with the chosen slot'));
    expect(mockActions.cast.mutate).toHaveBeenCalledWith({
      input: expect.objectContaining({ slot: { kind: 'standard', level: 1 } }),
      currentUsed: 0,
    });
  });

  it('warns that casting a concentration spell ends the current one', async () => {
    await renderWithTheme(<SpellsTab {...props} data={data({ concentrationRef: 'srd:haste' })} />);
    await fireEvent.press(screen.getByLabelText('Cast Bless'));
    expect(screen.getByText('Casting this ends your concentration on Haste.')).toBeTruthy();
  });

  it('says so when no slot is left, but still allows a ritual', async () => {
    const d = data();
    d.slotState = { ...d.slotState, used: [2, 1, 0, 0, 0, 0, 0, 0, 0] };
    await renderWithTheme(<SpellsTab {...props} data={d} />);
    await fireEvent.press(screen.getByLabelText('Cast Find Familiar'));
    expect(screen.getByText('No spell slots left for this spell.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Cast as ritual (no slot)'));
    expect(mockActions.cast.mutate).toHaveBeenCalledWith({
      input: expect.objectContaining({ slot: null, ritual: true }),
      currentUsed: 0,
    });
  });

  it('will not cast an unprepared spell, and enforces the prepare limit', async () => {
    await renderWithTheme(<SpellsTab {...props} data={data()} />);
    expect(screen.queryByLabelText('Cast Sleep')).toBeNull();
    // The limit is 2 and 3 spells are already prepared, so preparing Sleep is refused.
    const chips = screen.getAllByLabelText('Prepared');
    await fireEvent.press(chips[2]!); // Sleep
    expect(screen.getByText('You can prepare at most 2 spells. Unprepare one first.')).toBeTruthy();
    expect(mockActions.prepare.mutate).not.toHaveBeenCalled();
  });

  it('prepares within the limit', async () => {
    const d = data();
    d.casters[0]!.preparedLimit = 5;
    await renderWithTheme(<SpellsTab {...props} data={d} />);
    const chips = screen.getAllByLabelText('Prepared');
    await fireEvent.press(chips[2]!); // Sleep
    expect(mockActions.prepare.mutate).toHaveBeenCalledTimes(1);
  });

  it('shows the concentration banner with the save DC and a roll button', async () => {
    await renderWithTheme(
      <SpellsTab {...props} concentrationDC={11} data={data({ concentrationRef: 'srd:bless' })} />,
    );
    expect(screen.getByText('Concentrating on Bless')).toBeTruthy();
    expect(screen.getByText('Constitution saving throw, DC 11')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Roll Constitution save'));
    expect(props.onRollConcentrationSave).toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('End concentration'));
    expect(mockActions.endConcentration.mutate).toHaveBeenCalled();
    expect(props.onConcentrationEnded).toHaveBeenCalled();
  });

  it('opens the add screen and the compendium entry, and removes a spell', async () => {
    await renderWithTheme(<SpellsTab {...props} data={data()} />);
    await fireEvent.press(screen.getByLabelText('Add spells'));
    expect(mockPush).toHaveBeenCalledWith('/characters/c1/spells/add');
    await fireEvent.press(screen.getByText('Shield'));
    expect(mockPush).toHaveBeenCalledWith('/compendium/spells/shield');
    await fireEvent.press(screen.getByLabelText('Remove Shield'));
    expect(mockActions.remove.mutate).toHaveBeenCalledWith('s1');
  });
});

describe('accessibility', () => {
  it('the tab, its slot circles and the cast sheet have named controls', async () => {
    await renderWithTheme(
      <SpellsTab {...props} data={data({ concentrationRef: 'srd:haste' })} concentrationDC={12} />,
    );
    expectAccessible();
    await fireEvent.press(screen.getByLabelText('Cast Shield'));
    expectAccessible();
  });
});
