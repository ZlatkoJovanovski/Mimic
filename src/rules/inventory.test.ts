import {
  isContainerName,
  canAttune,
  canPutInContainer,
  groupByContainer,
  MAX_ATTUNED,
} from './inventory';

const items = [
  { id: 'pack', containerId: null },
  { id: 'pouch', containerId: 'pack' },
  { id: 'rope', containerId: 'pouch' },
  { id: 'sword', containerId: null },
];

describe('attunement', () => {
  it('allows up to three attuned items', () => {
    expect(MAX_ATTUNED).toBe(3);
    expect(canAttune(0)).toBe(true);
    expect(canAttune(2)).toBe(true);
    expect(canAttune(3)).toBe(false);
  });
});

describe('containers', () => {
  it('refuses putting an item in itself or in its own contents', () => {
    expect(canPutInContainer(items, 'pack', 'pack')).toBe(false);
    expect(canPutInContainer(items, 'pack', 'rope')).toBe(false);
    expect(canPutInContainer(items, 'pack', 'pouch')).toBe(false);
  });

  it('allows valid moves and taking an item out', () => {
    expect(canPutInContainer(items, 'sword', 'pack')).toBe(true);
    expect(canPutInContainer(items, 'rope', 'pack')).toBe(true);
    expect(canPutInContainer(items, 'rope', null)).toBe(true);
  });

  it('refuses to make an existing loop worse', () => {
    const loop = [
      { id: 'a', containerId: 'b' },
      { id: 'b', containerId: 'a' },
      { id: 'c', containerId: null },
    ];
    expect(canPutInContainer(loop, 'c', 'a')).toBe(false);
  });

  it('groups loose items first, then one group per container', () => {
    const groups = groupByContainer(items);
    expect(groups[0]!.container).toBeNull();
    expect(groups[0]!.items.map((i) => i.id)).toEqual(['pack', 'sword']);
    expect(groups.slice(1).map((g) => [g.container!.id, g.items.map((i) => i.id)])).toEqual([
      ['pack', ['pouch']],
      ['pouch', ['rope']],
    ]);
  });

  it('treats an item whose container is missing as loose', () => {
    const groups = groupByContainer([{ id: 'x', containerId: 'gone' }]);
    expect(groups[0]!.items.map((i) => i.id)).toEqual(['x']);
    expect(groups).toHaveLength(1);
  });
});

describe('isContainerName', () => {
  it('accepts bags, packs, chests and similar', () => {
    for (const n of [
      'Backpack',
      'Bag of Holding',
      'Component pouch',
      'Chest',
      'Sack',
      'Quiver',
      'Map or scroll case',
      'Handy Haversack',
      'Portable Hole',
    ])
      expect(isContainerName(n)).toBe(true);
  });
  it('rejects armor, weapons, jewelry and books', () => {
    for (const n of [
      'Spellbook',
      'Quarterstaff',
      'Amulet of Health',
      'Chain Mail',
      'Shield',
      'Longsword',
      'Rope, hempen (50 feet)',
      'Breastplate',
    ])
      expect(isContainerName(n)).toBe(false);
  });
});
