import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { emptyDraft, type CreationDraft } from '@/features/creation/draft';

interface DraftState {
  draft: CreationDraft;
  /** Merge changes into the draft. */
  patch: (changes: Partial<CreationDraft>) => void;
  /** Set the answer to one choice prompt. */
  setChoice: (id: string, picked: string[]) => void;
  /** Discard everything and start over. */
  reset: () => void;
}

// Synchronous adapter so a half-finished character is restored before the first render.
const syncStorage = {
  getItem: (key: string) => Storage.getItemSync(key),
  setItem: (key: string, value: string) => Storage.setItemSync(key, value),
  removeItem: (key: string) => {
    Storage.removeItemSync(key);
  },
};

export const useCreationDraft = create<DraftState>()(
  persist(
    (set) => ({
      draft: emptyDraft(),
      patch: (changes) => set((s) => ({ draft: { ...s.draft, ...changes } })),
      setChoice: (id, picked) =>
        set((s) => ({ draft: { ...s.draft, choices: { ...s.draft.choices, [id]: picked } } })),
      reset: () => set({ draft: emptyDraft() }),
    }),
    {
      name: 'mimic.creation-draft',
      version: 1,
      storage: createJSONStorage(() => syncStorage),
      partialize: (s) => ({ draft: s.draft }),
    },
  ),
);
