import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

import { CurrencyCard } from './components/CurrencyCard';
import { InventoryTab } from './components/InventoryTab';
import type { InventoryEntry } from './inventory-data';

const mockPush = jest.fn();
const mockActions = {
  add: { mutate: jest.fn() },
  update: { mutate: jest.fn(), error: null },
  remove: { mutate: jest.fn() },
  coins: { mutate: jest.fn() },
};
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('./hooks/use-inventory', () => ({ useInventoryActions: () => mockActions }));

const item = (over: Partial<InventoryEntry>): InventoryEntry => ({
  id: 'i1',
  itemRef: 'srd:longsword',
  name: 'Longsword',
  category: 'weapon',
  quantity: 1,
  weightEach: 3,
  weightOverridden: false,
  equipped: false,
  attuned: false,
  containerId: null,
  requiresAttunement: false,
  equippable: true,
  isContainer: false,
  homebrew: false,
  notes: '',
  ...over,
});

const load = {
  capacity: 225,
  encumberedAt: 75,
  heavilyEncumberedAt: 150,
  liftLimit: 450,
  weight: 80,
  carried: 80,
  status: 'encumbered' as const,
  speedPenalty: 10,
  speedLimit: null,
  disadvantage: false,
};
const purse = { cp: 5, sp: 0, ep: 0, gp: 15, pp: 0 };

const renderTab = (items: InventoryEntry[]) =>
  renderWithTheme(<InventoryTab characterId="c1" items={items} purse={purse} load={load} />);

beforeEach(() => jest.clearAllMocks());

describe('Inventory tab', () => {
  it('shows the load and the encumbrance status', async () => {
    await renderTab([item({})]);
    expect(screen.getByText('Carrying 80 of 225 lb')).toBeTruthy();
    expect(screen.getByText(/Encumbered · speed −10 ft/)).toBeTruthy();
  });

  it('equips and removes an item and changes its quantity', async () => {
    await renderTab([item({})]);
    await fireEvent.press(screen.getByLabelText('Equip Longsword'));
    expect(mockActions.update.mutate).toHaveBeenCalledWith({
      id: 'i1',
      patch: { equipped: true },
    });
    await fireEvent.press(screen.getByLabelText('Remove Longsword'));
    expect(mockActions.remove.mutate).toHaveBeenCalledWith('i1');
  });

  it('warns instead of attuning a fourth item', async () => {
    const attuned = ['a', 'b', 'c'].map((id) =>
      item({ id, name: `Ring ${id}`, attuned: true, requiresAttunement: true, equippable: false }),
    );
    const fourth = item({
      id: 'd',
      name: 'Cloak',
      requiresAttunement: true,
      equippable: false,
    });
    await renderTab([...attuned, fourth]);
    expect(screen.getByText('Attuned to 3 of 3 items')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Attune to Cloak'));
    expect(screen.getByText(/at most 3 items/)).toBeTruthy();
    expect(mockActions.update.mutate).not.toHaveBeenCalled();
    // Ending attunement on one is always allowed.
    await fireEvent.press(screen.getByLabelText('End attunement to Ring a'));
    expect(mockActions.update.mutate).toHaveBeenCalledWith({ id: 'a', patch: { attuned: false } });
  });

  it('groups items inside their container and can move an item into one', async () => {
    const pack = item({
      id: 'pack',
      name: 'Backpack',
      equippable: false,
      isContainer: true,
      category: 'gear',
    });
    const rope = item({ id: 'rope', name: 'Rope', containerId: 'pack', equippable: false });
    const sword = item({ id: 'sword', name: 'Sword' });
    await renderTab([pack, rope, sword]);
    expect(screen.getByText('In Backpack')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Move Sword'));
    await fireEvent.press(screen.getByLabelText('Put in Backpack'));
    expect(mockActions.update.mutate).toHaveBeenCalledWith({
      id: 'sword',
      patch: { containerId: 'pack' },
    });
  });

  it('does not offer an item as a container for something inside it', async () => {
    const pack = item({ id: 'pack', name: 'Backpack', equippable: false, isContainer: true });
    const rope = item({ id: 'rope', name: 'Rope', containerId: 'pack', equippable: false });
    await renderTab([pack, rope]);
    await fireEvent.press(screen.getByLabelText('Move Backpack'));
    expect(screen.queryByLabelText('Put in Rope')).toBeNull();
    expect(screen.queryByLabelText('Put in Backpack')).toBeNull();
  });

  it('says Equip or Unequip, and Attune or Unattune, by state', async () => {
    await renderTab([
      item({ id: 'a', name: 'Axe' }),
      item({ id: 'b', name: 'Mace', equipped: true }),
      item({ id: 'c', name: 'Ring', equippable: false, requiresAttunement: true }),
      item({ id: 'd', name: 'Amulet', equippable: false, requiresAttunement: true, attuned: true }),
    ]);
    expect(screen.getByLabelText('Equip Axe')).toBeTruthy();
    expect(screen.getByLabelText('Unequip Mace')).toBeTruthy();
    expect(screen.getByLabelText('Attune to Ring')).toBeTruthy();
    expect(screen.getByLabelText('End attunement to Amulet')).toBeTruthy();
    expect(screen.getAllByText('Equip')).toHaveLength(1);
    expect(screen.getAllByText('Unequip')).toHaveLength(1);
    expect(screen.getAllByText('Attune')).toHaveLength(1);
    expect(screen.getAllByText('Unattune')).toHaveLength(1);
  });

  it('only offers real containers in the move list', async () => {
    const pack = item({ id: 'pack', name: 'Backpack', equippable: false, isContainer: true });
    const staff = item({ id: 'staff', name: 'Quarterstaff' });
    const sword = item({ id: 'sword', name: 'Sword' });
    await renderTab([pack, staff, sword]);
    await fireEvent.press(screen.getByLabelText('Move Sword'));
    expect(screen.getByLabelText('Put in Backpack')).toBeTruthy();
    expect(screen.queryByLabelText('Put in Quarterstaff')).toBeNull();
  });

  it('opens the add screen', async () => {
    await renderTab([]);
    expect(screen.getByText('You are not carrying anything yet.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Add item'));
    expect(mockPush).toHaveBeenCalledWith('/characters/c1/inventory/add');
  });
});

describe('Currency card', () => {
  const onChange = jest.fn();
  const renderCard = (p = purse) => renderWithTheme(<CurrencyCard purse={p} onChange={onChange} />);
  beforeEach(() => onChange.mockClear());

  it('adds coins', async () => {
    await renderCard();
    await fireEvent.changeText(screen.getByLabelText('Amount'), '10');
    await fireEvent.press(screen.getByLabelText('Add'));
    expect(onChange).toHaveBeenCalledWith({ cp: 5, sp: 0, ep: 0, gp: 25, pp: 0 });
  });

  it('spends with change from a bigger coin', async () => {
    await renderCard({ cp: 0, sp: 0, ep: 0, gp: 0, pp: 1 });
    await fireEvent.changeText(screen.getByLabelText('Amount'), '3');
    await fireEvent.press(screen.getByLabelText('gp coins'));
    await fireEvent.press(screen.getByLabelText('Spend'));
    // 1 pp = 10 gp; paying 3 gp leaves 7 gp.
    expect(onChange).toHaveBeenCalledWith({ cp: 0, sp: 0, ep: 0, gp: 7, pp: 0 });
  });

  it('refuses to spend more than you have', async () => {
    await renderCard();
    await fireEvent.changeText(screen.getByLabelText('Amount'), '999');
    await fireEvent.press(screen.getByLabelText('Spend'));
    expect(screen.getByText('Not enough coins.')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('converts coins and explains when it is not exact', async () => {
    await renderCard({ cp: 0, sp: 25, ep: 0, gp: 0, pp: 0 });
    await fireEvent.changeText(screen.getByLabelText('Amount'), '20');
    await fireEvent.press(screen.getByLabelText('sp coins'));
    await fireEvent.press(screen.getByLabelText('Convert to gp'));
    await fireEvent.press(screen.getByLabelText('Convert'));
    expect(onChange).toHaveBeenCalledWith({ cp: 0, sp: 5, ep: 0, gp: 2, pp: 0 });

    onChange.mockClear();
    await fireEvent.changeText(screen.getByLabelText('Amount'), '5');
    await fireEvent.press(screen.getByLabelText('Convert'));
    expect(screen.getByText(/cannot be converted exactly/)).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('simplifies to the fewest coins', async () => {
    await renderCard({ cp: 150, sp: 20, ep: 0, gp: 0, pp: 0 });
    await fireEvent.press(screen.getByLabelText('Simplify (fewest coins)'));
    // 150 cp + 20 sp = 350 cp = 3 gp + 5 sp
    expect(onChange).toHaveBeenCalledWith({ cp: 0, sp: 5, ep: 0, gp: 3, pp: 0 });
  });
});

describe('accessibility', () => {
  it('the tab and the move sheet have named controls', async () => {
    const pack = item({ id: 'pack', name: 'Backpack', equippable: false, isContainer: true });
    const sword = item({ id: 'sword', name: 'Sword', requiresAttunement: true });
    await renderTab([pack, sword]);
    expectAccessible();
    await fireEvent.press(screen.getByLabelText('Move Sword'));
    expectAccessible();
  });
});
