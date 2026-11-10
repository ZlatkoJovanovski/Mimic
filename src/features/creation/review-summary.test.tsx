import '@/i18n';

import { screen } from '@testing-library/react-native';

import { deriveCharacter } from '@/rules/character/derive';
import { emptyLookups, type CharacterSnapshot } from '@/rules/character/types';
import { renderWithTheme } from '@/test/render';

import { ReviewSummary } from './components/ReviewSummary';

const lookups = emptyLookups();
lookups.classes.set('fighter', {
  index: 'fighter',
  name: 'Fighter',
  hitDie: 10,
  savingThrows: ['str', 'con'],
  proficiencyIndexes: [
    'saving-throw-str',
    'saving-throw-con',
    'all-armor',
    'shields',
    'simple-weapons',
    'martial-weapons',
  ],
  spellcastingAbility: null,
});
lookups.races.set('human', {
  index: 'human',
  name: 'Human',
  speed: 30,
  size: 'Medium',
  abilityBonuses: ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((ability) => ({
    ability,
    bonus: 1,
  })),
  traitIndexes: [],
});

const snapshot: CharacterSnapshot = {
  name: 'Brannoc',
  raceIndex: 'human',
  subraceIndex: null,
  backgroundIndex: null,
  customBackground: null,
  abilities: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
  classes: [{ classIndex: 'fighter', subclassIndex: null, level: 1, hpRolls: [] }],
  choices: {},
  proficiencies: [{ kind: 'skill', ref: 'athletics', level: 'proficient', source: 'class' }],
  modifiers: [],
  inventory: [],
  coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
  hp: { current: 12, temp: 0, maxOverride: null },
  xp: 0,
  settings: { encumbranceVariant: 'standard', coinWeight: false },
};

describe('ReviewSummary', () => {
  it('shows the derived numbers, saves, skills and starting gear', async () => {
    const sheet = deriveCharacter(snapshot, lookups);
    await renderWithTheme(
      <ReviewSummary
        sheet={sheet}
        data={{
          name: 'Brannoc',
          raceName: 'Human',
          className: 'Fighter',
          items: ['Chain Mail', 'Longsword'],
          spells: [],
        }}
      />,
    );
    expect(screen.getByText('Brannoc')).toBeTruthy();
    expect(screen.getByText('Human Fighter 1')).toBeTruthy();
    expect(screen.getByLabelText('HP 12')).toBeTruthy();
    expect(screen.getByLabelText('AC 12')).toBeTruthy(); // 10 + Dex 14 (+2)
    expect(screen.getByLabelText('Strength 16, modifier +3')).toBeTruthy();
    expect(screen.getByText('Strength +5, Constitution +4')).toBeTruthy();
    expect(screen.getByText('Athletics +5')).toBeTruthy();
    expect(screen.getByText('Chain Mail, Longsword')).toBeTruthy();
    expect(screen.queryByText('Spells')).toBeNull(); // empty sections are hidden
  });

  it('shows subclass and spells when present', async () => {
    const sheet = deriveCharacter(snapshot, lookups);
    await renderWithTheme(
      <ReviewSummary
        sheet={sheet}
        data={{
          name: 'Elara',
          raceName: 'Elf',
          className: 'Cleric',
          subclassName: 'Life',
          items: [],
          spells: ['Bless', 'Light'],
        }}
      />,
    );
    expect(screen.getByText('Elf Cleric (Life) 1')).toBeTruthy();
    expect(screen.getByText('Bless, Light')).toBeTruthy();
  });
});
