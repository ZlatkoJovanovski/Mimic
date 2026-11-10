import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/lib/query-client';

import { characterKeys } from '../keys';
import { useCharacters, useCreateCharacter } from './use-characters';

const mockList = jest.fn();
const mockCreate = jest.fn();

jest.mock('@/db/user/client', () => ({ getUserDb: () => ({ fake: 'db' }) }));
jest.mock('@/db/user/repos/characters', () => ({
  listCharacters: (...args: unknown[]) => mockList(...args),
  createCharacter: (...args: unknown[]) => mockCreate(...args),
  getAggregate: jest.fn(),
  duplicateCharacter: jest.fn(),
  softDeleteCharacter: jest.fn(),
  updateCharacter: jest.fn(),
}));

const clients: QueryClient[] = [];

beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  clients.forEach((c) => c.clear());
  clients.length = 0;
});

function wrapper() {
  const client = createQueryClient();
  clients.push(client);
  const Wrap = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, Wrap };
}

describe('characterKeys', () => {
  it('builds stable keys under one root', () => {
    expect(characterKeys.list({ campaignId: 'c' })).toEqual([
      'characters',
      'list',
      { campaignId: 'c' },
    ]);
    expect(characterKeys.detail('x')).toEqual(['characters', 'detail', 'x']);
  });
});

describe('useCharacters', () => {
  it('loads the list from the repository', async () => {
    mockList.mockReturnValue([{ id: 'a', name: 'Elara' }]);
    const { Wrap } = wrapper();
    const { result } = await renderHook(() => useCharacters(), { wrapper: Wrap });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([{ id: 'a', name: 'Elara' }]);
    expect(mockList).toHaveBeenCalledWith({ fake: 'db' }, {});
  });

  it('surfaces repository errors without retrying', async () => {
    mockList.mockImplementation(() => {
      throw new Error('boom');
    });
    const { Wrap } = wrapper();
    const { result } = await renderHook(() => useCharacters(), { wrapper: Wrap });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('boom');
    expect(mockList).toHaveBeenCalledTimes(1);
  });
});

describe('useCreateCharacter', () => {
  it('creates through the repository and refreshes the list', async () => {
    mockList.mockReturnValue([]);
    mockCreate.mockReturnValue('new-id');
    const { Wrap } = wrapper();
    const { result } = await renderHook(
      () => ({ list: useCharacters(), create: useCreateCharacter() }),
      {
        wrapper: Wrap,
      },
    );
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    expect(mockList).toHaveBeenCalledTimes(1);

    mockList.mockReturnValue([{ id: 'new-id', name: 'Hero' }]);
    result.current.create.mutate({
      name: 'Hero',
      classes: [{ classRef: 'srd:fighter', level: 1 }],
    });
    await waitFor(() => expect(result.current.list.data).toEqual([{ id: 'new-id', name: 'Hero' }]));
    expect(mockCreate).toHaveBeenCalledWith(
      { fake: 'db' },
      { name: 'Hero', classes: [{ classRef: 'srd:fighter', level: 1 }] },
    );
  });
});
