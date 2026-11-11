import '@/i18n';

import { act, fireEvent, renderHook, screen } from '@testing-library/react-native';

import Journal from '@/app/(tabs)/more/journal';
import type { Note } from '@/db/user/repos/notes';
import { HIT_END, HIT_START } from '@/features/compendium/fts-query';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

import { CharacterNotes } from './components/CharacterNotes';
import { NoteEditor } from './components/NoteEditor';
import { useAutosave } from './hooks/use-autosave';

const mockPush = jest.fn();
const mockCreate = jest.fn();
let mockNotes: Note[] = [];
let mockHits: { id: string; title: string; snippet: string }[] = [];

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('./hooks/use-notes', () => ({
  useNotes: () => ({ data: mockNotes }),
  useTags: () => ({ data: ['loot', 'npc'] }),
  useNoteSearch: () => ({ data: mockHits }),
  useNoteActions: () => ({ create: { mutate: mockCreate, isPending: false } }),
}));
jest.mock('@/lib/use-debounced-value', () => ({ useDebouncedValue: (v: string) => v }));

const note = (over: Partial<Note>): Note => ({
  id: 'n1',
  characterId: null,
  campaignId: null,
  title: 'Session 1',
  body: 'We met a dragon.',
  tags: ['npc'],
  sessionDate: '2026-03-14',
  pinned: 0,
  deletedAt: null,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockNotes = [
    note({}),
    note({ id: 'n2', title: '', body: 'Loose thoughts', tags: [], sessionDate: null, pinned: 1 }),
  ];
  mockHits = [];
});

describe('useAutosave', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('saves once, 500 ms after the last change', async () => {
    const save = jest.fn();
    const { rerender } = await renderHook<void, { v: { body: string } }>(
      ({ v }) => useAutosave(v, save),
      {
        initialProps: { v: { body: 'a' } },
      },
    );
    await rerender({ v: { body: 'ab' } });
    await act(async () => jest.advanceTimersByTime(300));
    await rerender({ v: { body: 'abc' } });
    await act(async () => jest.advanceTimersByTime(499));
    expect(save).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(1));
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ body: 'abc' });
  });

  it('does not save the starting value, or a change that was undone', async () => {
    const save = jest.fn();
    const { rerender } = await renderHook<void, { v: { body: string } }>(
      ({ v }) => useAutosave(v, save),
      {
        initialProps: { v: { body: 'a' } },
      },
    );
    await act(async () => jest.advanceTimersByTime(2000));
    await rerender({ v: { body: 'b' } });
    await rerender({ v: { body: 'a' } });
    await act(async () => jest.advanceTimersByTime(2000));
    expect(save).not.toHaveBeenCalled();
  });

  it('saves a pending change right away when the screen closes', async () => {
    const save = jest.fn();
    const { rerender, unmount } = await renderHook<void, { v: { body: string } }>(
      ({ v }) => useAutosave(v, save),
      {
        initialProps: { v: { body: 'a' } },
      },
    );
    await rerender({ v: { body: 'typed just now' } });
    await unmount();
    expect(save).toHaveBeenCalledWith({ body: 'typed just now' });
  });
});

describe('Note editor', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const renderEditor = async (n = note({}), onSave = jest.fn(), onDelete = jest.fn()) => {
    await renderWithTheme(<NoteEditor note={n} onSave={onSave} onDelete={onDelete} />);
    return { onSave, onDelete };
  };

  it('autosaves edits to the title, body and tags together', async () => {
    const { onSave } = await renderEditor();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Session 1: the dragon');
    await fireEvent.changeText(screen.getByLabelText('Note (Markdown)'), 'We fled.');
    await fireEvent.changeText(screen.getByLabelText('Tags'), '#Plot, NPC, plot');
    expect(onSave).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(500));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({
      title: 'Session 1: the dragon',
      body: 'We fled.',
      tags: ['plot', 'npc'],
      sessionDate: '2026-03-14',
    });
  });

  it('shows a Markdown preview', async () => {
    await renderEditor(note({ body: 'Found **gold**' }));
    await fireEvent.press(screen.getByLabelText('Preview'));
    expect(screen.getByText('gold')).toBeTruthy();
    expect(screen.queryByLabelText('Note (Markdown)')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Write'));
    expect(screen.getByLabelText('Note (Markdown)')).toBeTruthy();
  });

  it('holds back an invalid date and saves it once it is real', async () => {
    const { onSave } = await renderEditor();
    await fireEvent.changeText(screen.getByLabelText('Session date (YYYY-MM-DD)'), '2026-02-3');
    expect(screen.getByText('Use a real date in the format YYYY-MM-DD.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'x');
    await act(async () => jest.advanceTimersByTime(500));
    expect(onSave.mock.calls[0]![0]).not.toHaveProperty('sessionDate');
    await fireEvent.changeText(screen.getByLabelText('Session date (YYYY-MM-DD)'), '2026-02-23');
    await act(async () => jest.advanceTimersByTime(500));
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ sessionDate: '2026-02-23' }));
    await fireEvent.changeText(screen.getByLabelText('Session date (YYYY-MM-DD)'), '');
    await act(async () => jest.advanceTimersByTime(500));
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ sessionDate: null }));
  });

  it('pins immediately and asks twice before deleting', async () => {
    const { onSave, onDelete } = await renderEditor();
    await fireEvent.press(screen.getByLabelText('Pin note'));
    expect(onSave).toHaveBeenCalledWith({ pinned: true });
    expect(screen.getByLabelText('Unpin note')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Delete note'));
    expect(onDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Tap again to delete'));
    expect(onDelete).toHaveBeenCalled();
  });

  it('fills in today with one tap', async () => {
    await renderEditor(note({ sessionDate: null }));
    await fireEvent.press(screen.getByLabelText('Today'));
    expect(screen.getByLabelText('Session date (YYYY-MM-DD)').props.value).toMatch(
      /^\d{4}-\d{2}-\d{2}$/,
    );
  });
});

describe('Journal list', () => {
  it('lists notes with pin, date and tags, and opens one', async () => {
    await renderWithTheme(<Journal />);
    expect(screen.getByLabelText('Session 1. 2026-03-14. npc')).toBeTruthy();
    expect(screen.getByLabelText('Pinned. Untitled note')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Session 1. 2026-03-14. npc'));
    expect(mockPush).toHaveBeenCalledWith('/more/journal/n1');
  });

  it('creates a note and opens it', async () => {
    await renderWithTheme(<Journal />);
    await fireEvent.press(screen.getByLabelText('New note'));
    expect(mockCreate).toHaveBeenCalledWith({}, expect.anything());
    mockCreate.mock.calls[0]![1].onSuccess('new1');
    expect(mockPush).toHaveBeenCalledWith('/more/journal/new1');
  });

  it('shows search results with the matching word, in search order', async () => {
    mockHits = [{ id: 'n2', title: '', snippet: `Loose ${HIT_START}thoughts${HIT_END} here` }];
    await renderWithTheme(<Journal />);
    await fireEvent.changeText(screen.getByLabelText('Search notes'), 'thoughts');
    expect(screen.queryByLabelText('Session 1. 2026-03-14. npc')).toBeNull();
    expect(screen.getByLabelText('Pinned. Untitled note')).toBeTruthy();
    expect(screen.getByText('thoughts')).toBeTruthy();
  });

  it('says so when a search finds nothing', async () => {
    await renderWithTheme(<Journal />);
    await fireEvent.changeText(screen.getByLabelText('Search notes'), 'zzz');
    expect(screen.getByText('No notes found')).toBeTruthy();
  });

  it('shows the empty state', async () => {
    mockNotes = [];
    await renderWithTheme(<Journal />);
    expect(screen.getByText('No notes yet')).toBeTruthy();
  });

  it('offers the tags in use as filters', async () => {
    await renderWithTheme(<Journal />);
    expect(screen.getByLabelText('#loot')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('#npc'));
    expect(screen.getByLabelText('#npc').props.accessibilityState.selected).toBe(true);
  });
});

describe('Character notes tab', () => {
  it('creates notes that belong to the character', async () => {
    await renderWithTheme(<CharacterNotes characterId="c1" />);
    await fireEvent.press(screen.getByLabelText('New note'));
    expect(mockCreate).toHaveBeenCalledWith({ characterId: 'c1' }, expect.anything());
  });

  it('says when the character has no notes', async () => {
    mockNotes = [];
    await renderWithTheme(<CharacterNotes characterId="c1" />);
    expect(screen.getByText('No notes for this character yet.')).toBeTruthy();
  });
});

describe('accessibility', () => {
  it('the list, the editor and the character notes have named controls', async () => {
    await renderWithTheme(<Journal />);
    expectAccessible();
  });

  it('the editor has named controls in both views', async () => {
    await renderWithTheme(<NoteEditor note={note({})} onSave={jest.fn()} onDelete={jest.fn()} />);
    expectAccessible();
    await fireEvent.press(screen.getByLabelText('Preview'));
    expectAccessible();
  });

  it('the character notes tab has named controls', async () => {
    await renderWithTheme(<CharacterNotes characterId="c1" />);
    expectAccessible();
  });
});
