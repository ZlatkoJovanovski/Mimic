/** @jest-environment node */
import { createCharacter, getAggregate } from '@/db/user/repos/characters';
import { grantedFeatureIds, setFeatureGranted } from '@/db/user/repos/granted-features';
import { createHomebrew, softDeleteHomebrew } from '@/db/user/repos/homebrew';
import { loadRestData } from '@/features/rest/rest-data';
import { deriveCharacter } from '@/rules/character/derive';
import { createTestUserDb } from '@/test/db';
import { createTestSrdDb } from '@/test/srd-db';

import { applyHomebrew } from './homebrew-items';
import { loadRulesLookups } from './rules-lookups';
import { snapshotFromAggregate } from './snapshot';

const srd = createTestSrdDb();
const user = createTestUserDb();
afterAll(() => {
  srd.close();
  user.sqlite.close();
});

const settings = { encumbranceVariant: 'standard', coinWeight: false } as const;

const hero = createCharacter(user.db, {
  name: 'Hero',
  raceRef: 'srd:human',
  classes: [{ classRef: 'srd:fighter', level: 3 }],
  abilities: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 10 },
} as never);

const stoneSkin = createHomebrew(user.db, {
  kind: 'feature',
  name: 'Stone Skin',
  data: {
    desc: 'Your skin hardens.',
    modifiers: [{ target: 'ac', value: 1, label: '' }],
    resource: { name: 'Stone Skin', max: 3, resetOn: 'short' },
  },
});

function sheetOf() {
  const aggregate = getAggregate(user.db, hero)!;
  const base = snapshotFromAggregate(aggregate, settings);
  const lookups = loadRulesLookups(srd.db, base);
  const { snapshot, features } = applyHomebrew(user.db, base, lookups);
  return { aggregate, snapshot, features, sheet: deriveCharacter(snapshot, lookups) };
}

describe('granting homebrew features', () => {
  it('finds the granted ids among a character’s choices', () => {
    expect(
      grantedFeatureIds({
        'homebrew:feature:a': true,
        'homebrew:feature:b': false,
        'level:fighter:4:asi': { str: 2 },
      }),
    ).toEqual(['a']);
  });

  it('adds the feature’s bonuses once it is granted, and removes them when taken away', () => {
    const before = sheetOf().sheet.armorClass.value;
    setFeatureGranted(user.db, hero, stoneSkin, true);
    setFeatureGranted(user.db, hero, stoneSkin, true); // granting twice changes nothing
    const granted = sheetOf();
    expect(granted.features.map((f) => f.name)).toEqual(['Stone Skin']);
    expect(granted.sheet.armorClass.value).toBe(before + 1);
    expect(granted.sheet.armorClass.breakdown.map((b) => b.label)).toContain('Stone Skin');

    setFeatureGranted(user.db, hero, stoneSkin, false);
    expect(sheetOf().sheet.armorClass.value).toBe(before);
  });

  it('gives the rest screen a resource for a feature that has one', () => {
    setFeatureGranted(user.db, hero, stoneSkin, true);
    const { aggregate, snapshot, sheet, features } = sheetOf();
    const rest = loadRestData(srd.db, { aggregate, snapshot, sheet, homebrewFeatures: features });
    expect(rest.defs).toContainEqual(
      expect.objectContaining({
        key: `hb:${stoneSkin}`,
        name: 'Stone Skin',
        max: 3,
        resetOn: 'short',
      }),
    );
    expect(rest.resources.find((r) => r.key === `hb:${stoneSkin}`)?.current).toBe(3);
  });

  it('ignores a granted feature that has since been deleted', () => {
    setFeatureGranted(user.db, hero, stoneSkin, true);
    softDeleteHomebrew(user.db, stoneSkin);
    expect(sheetOf().features).toEqual([]);
  });
});
