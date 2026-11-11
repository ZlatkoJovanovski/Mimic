import type { AbilityKey } from '@/domain/enums';
import { refLabel } from '@/lib/ref-label';

import { i18n } from './index';

/** "Strength" in the current language. The tree is rebuilt when the language changes. */
export const abilityName = (a: AbilityKey | string): string => i18n.t(`abilities.${a}`);

/** "Sleight of Hand" in the current language; unknown skills fall back to a readable index. */
export function skillName(ref: string): string {
  const index = ref.replace(/^.*:/, '');
  const key = `skills.${index}`;
  return i18n.exists(key) ? i18n.t(key) : refLabel(ref);
}
