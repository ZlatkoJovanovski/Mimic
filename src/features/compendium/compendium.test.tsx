import '@/i18n';

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import Compendium from '@/app/(tabs)/compendium';
import type { Monster } from '@/db/srd/repos/monsters';
import type { Spell } from '@/db/srd/repos/spells';
import type { SearchHit } from '@/db/srd/search';
import { renderWithTheme } from '@/test/render';

import { MonsterStatBlock } from './components/MonsterStatBlock';
import { SpellDetail } from './components/SpellDetail';
import { HIT_END, HIT_START } from './fts-query';

const mockPush = jest.fn();
const mockUseSearch = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('./hooks/use-search', () => ({ useSearch: (q: string) => mockUseSearch(q) }));

const hit = (over: Partial<SearchHit>): SearchHit => ({
  kind: 'spell',
  ref: 'fireball',
  name: 'Fireball',
  snippet: `A bright streak ${HIT_START}fire${HIT_END}`,
  score: -5,
  source: 'srd',
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockUseSearch.mockReturnValue({ data: undefined, isFetching: false });
});

describe('Compendium screen', () => {
  it('shows category tiles when nothing is typed', async () => {
    await renderWithTheme(<Compendium />);
    expect(screen.getByLabelText('Spells')).toBeTruthy();
    expect(screen.getByLabelText('Monsters')).toBeTruthy();
    expect(screen.getByText('Attribution and licences')).toBeTruthy();
    expect(screen.queryByText('No results')).toBeNull();
  });

  it('shows debounced results with highlighted snippets and opens a detail screen', async () => {
    mockUseSearch.mockImplementation((q: string) => ({
      data:
        q === 'fire'
          ? [hit({}), hit({ kind: 'monster', ref: 'fire-giant', name: 'Fire Giant', snippet: '' })]
          : [],
      isFetching: false,
    }));
    await renderWithTheme(<Compendium />);
    await fireEvent.changeText(
      screen.getByLabelText('Search spells, monsters, items, rules...'),
      'fire',
    );

    await waitFor(() => expect(screen.getByText('Fireball')).toBeTruthy());
    expect(screen.getByText('Fire Giant')).toBeTruthy();
    expect(screen.queryByLabelText('Spells')).toBeNull(); // grid is replaced by results
    // Debounced: the hook was asked for "fire" (after 150 ms), not for each keystroke.
    expect(mockUseSearch).toHaveBeenCalledWith('fire');

    await fireEvent.press(screen.getByLabelText('Fireball, Spell'));
    expect(mockPush).toHaveBeenCalledWith('/compendium/spells/fireball');
  });

  it('shows an empty state when nothing matches', async () => {
    mockUseSearch.mockReturnValue({ data: [], isFetching: false });
    await renderWithTheme(<Compendium />);
    await fireEvent.changeText(
      screen.getByLabelText('Search spells, monsters, items, rules...'),
      'zzzz',
    );
    await waitFor(() => expect(screen.getByText('No results')).toBeTruthy());
  });

  it('clearing the search brings the categories back', async () => {
    mockUseSearch.mockReturnValue({ data: [], isFetching: false });
    await renderWithTheme(<Compendium />);
    await fireEvent.changeText(
      screen.getByLabelText('Search spells, monsters, items, rules...'),
      'fire',
    );
    await fireEvent.press(screen.getByLabelText('Clear search'));
    expect(screen.getByLabelText('Spells')).toBeTruthy();
  });
});

const fireball: Spell = {
  index: 'fireball',
  name: 'Fireball',
  source: 'srd-5.1',
  data: '{}',
  level: 3,
  school: 'evocation',
  castingTime: '1 action',
  range: '150 feet',
  duration: 'Instantaneous',
  concentration: 0,
  ritual: 0,
  components: ['V', 'S', 'M'],
  material: 'A tiny ball of bat guano and sulfur.',
  desc: 'A bright streak flashes from your pointing finger.\n\nThe fire spreads around corners.',
  higherLevel: 'The damage increases by **1d6** for each slot level above 3rd.',
  damage: null,
  dc: null,
  classIndexes: ['sorcerer', 'wizard'],
  subclassIndexes: [],
};

describe('SpellDetail', () => {
  it('renders level, school, facts and the description', async () => {
    await renderWithTheme(<SpellDetail spell={fireball} />);
    expect(screen.getByText('3rd-level evocation')).toBeTruthy();
    expect(screen.getByText('150 feet')).toBeTruthy();
    expect(screen.getByText('V, S, M (A tiny ball of bat guano and sulfur.)')).toBeTruthy();
    expect(screen.getByText('Sorcerer, Wizard')).toBeTruthy();
    expect(screen.getByText('At higher levels')).toBeTruthy();
    expect(screen.queryByText('Concentration')).toBeNull();
  });

  it('shows concentration and ritual badges and the source of non-SRD spells', async () => {
    await renderWithTheme(
      <SpellDetail spell={{ ...fireball, concentration: 1, ritual: 1, source: 'deepm' }} />,
    );
    expect(screen.getByText('Concentration')).toBeTruthy();
    expect(screen.getByText('Ritual')).toBeTruthy();
    expect(screen.getByText('Source: Deep Magic for 5th Edition')).toBeTruthy();
  });
});

describe('MonsterStatBlock', () => {
  const goblin: Monster = {
    index: 'goblin',
    name: 'Goblin',
    source: 'srd-5.1',
    data: JSON.stringify({
      alignment: 'neutral evil',
      armor_class: [{ type: 'armor', value: 15 }],
      special_abilities: [
        { name: 'Nimble Escape', desc: 'The goblin can Disengage as a bonus action.' },
      ],
      actions: [{ name: 'Scimitar', desc: 'Melee Weapon Attack: +4 to hit.' }],
      languages: 'Common, Goblin',
    }),
    cr: 0.25,
    xp: 50,
    type: 'humanoid',
    size: 'Small',
    ac: 15,
    hp: 7,
    hpDice: '2d6',
    speed: { walk: '30 ft.' },
    stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
  };

  it('shows the core numbers and ability modifiers', async () => {
    await renderWithTheme(<MonsterStatBlock monster={goblin} />);
    expect(screen.getByText('Small humanoid')).toBeTruthy();
    expect(screen.getByText('15')).toBeTruthy();
    expect(screen.getByText('7 (2d6)')).toBeTruthy();
    expect(screen.getByText('1/4 (50 XP)')).toBeTruthy();
    expect(screen.getByLabelText('Dexterity 14, modifier +2')).toBeTruthy();
    expect(screen.getByLabelText('Strength 8, modifier −1')).toBeTruthy();
  });

  it('lists traits and actions', async () => {
    await renderWithTheme(<MonsterStatBlock monster={goblin} />);
    expect(screen.getByText('Traits')).toBeTruthy();
    expect(screen.getByText('Nimble Escape')).toBeTruthy();
    expect(screen.getByText('Actions')).toBeTruthy();
    expect(screen.getByText('Scimitar')).toBeTruthy();
    expect(screen.getByText('Common, Goblin')).toBeTruthy();
  });
});
