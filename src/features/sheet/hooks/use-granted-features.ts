import { useMutation, useQueryClient } from '@tanstack/react-query';

import { getUserDb } from '@/db/user/client';
import { setFeatureGranted } from '@/db/user/repos/granted-features';
import { characterKeys } from '@/features/characters/keys';

/** Give or take away homebrew features; the sheet numbers and resources refresh. */
export function useGrantedFeatureActions(characterId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ homebrewId, granted }: { homebrewId: string; granted: boolean }) =>
      setFeatureGranted(getUserDb(), characterId, homebrewId, granted),
    onSuccess: () => client.invalidateQueries({ queryKey: characterKeys.all }),
  });
}
