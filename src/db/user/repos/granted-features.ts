/**
 * Homebrew features a character has been given. Stored as character choices with the key
 * "homebrew:feature:<id>", so backups and duplicates carry them without any extra table.
 */
import { and, eq } from 'drizzle-orm';

import { newId } from '@/domain/ids';

import { characterChoices, characters } from '../schema';
import { stamp, touch, type UserDb } from './common';

export const GRANT_PREFIX = 'homebrew:feature:';

/** The homebrew feature ids found among a character's choices (key/value pairs). */
export const grantedFeatureIds = (choices: Record<string, unknown>): string[] =>
  Object.keys(choices)
    .filter((k) => k.startsWith(GRANT_PREFIX) && choices[k] === true)
    .map((k) => k.slice(GRANT_PREFIX.length));

/** Give a character a homebrew feature, or take it away. Giving one twice changes nothing. */
export function setFeatureGranted(
  db: UserDb,
  characterId: string,
  homebrewId: string,
  granted: boolean,
): void {
  const key = GRANT_PREFIX + homebrewId;
  db.transaction((tx) => {
    tx.delete(characterChoices)
      .where(and(eq(characterChoices.characterId, characterId), eq(characterChoices.key, key)))
      .run();
    if (granted) {
      tx.insert(characterChoices)
        .values({ id: newId(), characterId, key, value: true, ...stamp() })
        .run();
    }
    tx.update(characters).set(touch({})).where(eq(characters.id, characterId)).run();
  });
}
