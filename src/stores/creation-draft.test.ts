import Storage from 'expo-sqlite/kv-store';

import { emptyDraft } from '@/features/creation/draft';

import { useCreationDraft } from './creation-draft';

jest.mock('expo-sqlite/kv-store', () => {
  const mem = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemSync: (k: string) => mem.get(k) ?? null,
      setItemSync: (k: string, v: string) => void mem.set(k, v),
      removeItemSync: (k: string) => mem.delete(k),
    },
  };
});

describe('creation draft store', () => {
  beforeEach(() => useCreationDraft.getState().reset());

  it('starts empty in Quick mode', () => {
    expect(useCreationDraft.getState().draft).toEqual(emptyDraft());
    expect(useCreationDraft.getState().draft.mode).toBe('quick');
  });

  it('patches fields and sets choice answers', () => {
    const s = useCreationDraft.getState();
    s.patch({ name: 'Elara', classRef: 'srd:wizard' });
    s.setChoice('class:wizard:proficiencies:0', ['skill-arcana', 'skill-history']);
    const d = useCreationDraft.getState().draft;
    expect(d).toMatchObject({ name: 'Elara', classRef: 'srd:wizard' });
    expect(d.choices['class:wizard:proficiencies:0']).toEqual(['skill-arcana', 'skill-history']);
  });

  it('persists the draft so it survives an app restart', () => {
    useCreationDraft.getState().patch({ name: 'Persisted' });
    const raw = Storage.getItemSync('mimic.creation-draft');
    expect(JSON.parse(raw as string).state.draft.name).toBe('Persisted');
  });

  it('reset discards the draft', () => {
    useCreationDraft.getState().patch({ name: 'Gone', raceRef: 'srd:elf' });
    useCreationDraft.getState().reset();
    expect(useCreationDraft.getState().draft.name).toBe('');
    expect(useCreationDraft.getState().draft.raceRef).toBeNull();
  });
});
