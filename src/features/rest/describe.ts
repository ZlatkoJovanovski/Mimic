import type { useT } from '@/i18n';

import type { RestChange } from '@/rules/rest';

/** A readable line for each change a rest makes. */
export function describeChange(c: RestChange, t: ReturnType<typeof useT>): string {
  switch (c.kind) {
    case 'hp':
      return t('rest.change.hp', { from: c.from, to: c.to });
    case 'tempHp':
      return t('rest.change.tempHp', { amount: c.from });
    case 'hitDice':
      return t('rest.change.hitDice', { count: c.spent });
    case 'hitDiceRestored':
      return t('rest.change.hitDiceRestored', { count: c.count });
    case 'resource':
      return t('rest.change.resource', { name: c.name, from: c.from, to: c.to });
    case 'slots':
      return t('rest.change.slots');
    case 'pactSlots':
      return t('rest.change.pactSlots');
    case 'exhaustion':
      return t('rest.change.exhaustion', { from: c.from, to: c.to });
    case 'deathSaves':
      return t('rest.change.deathSaves');
    case 'concentration':
      return t('rest.change.concentration');
  }
}
