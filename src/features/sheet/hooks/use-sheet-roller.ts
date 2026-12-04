import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { performRoll, rollKeys } from '@/features/dice/hooks/use-roll';
import { critState } from '@/features/dice/format';
import { useT } from '@/i18n';
import type { DerivedAttack } from '@/rules/attacks';
import { damageExpression, withBonus } from '@/rules/dice/roll';
import { ParseError } from '@/rules/dice/types';
import { useDiceTray } from '@/stores/dice-tray';

/** Rolls from the character sheet: checks, saves, attacks and damage. Results show as a toast. */
export function useSheetRoller(characterId: string) {
  const t = useT();
  const client = useQueryClient();
  const mode = useDiceTray((s) => s.mode);
  const [message, setMessage] = useState<string | null>(null);

  const run = (label: string, expression: string, withMode: boolean, forceDisadvantage = false) => {
    // Forced disadvantage (armor without proficiency) cancels advantage from the dice tray.
    const used = !withMode
      ? 'normal'
      : forceDisadvantage
        ? mode === 'adv'
          ? 'normal'
          : 'dis'
        : mode;
    try {
      const r = performRoll({ expression, label, characterId, mode: used });
      void client.invalidateQueries({ queryKey: rollKeys.all });
      const crit = critState(r);
      const suffix =
        crit === 'crit' ? ` ${t('dice.crit')}` : crit === 'fumble' ? ` ${t('dice.fumble')}` : '';
      const modeText =
        used !== 'normal' ? ` (${t(used === 'adv' ? 'dice.advantage' : 'dice.disadvantage')})` : '';
      setMessage(`${label}${modeText}: ${r.total}${suffix}`);
    } catch (e) {
      setMessage(e instanceof ParseError ? e.message : t('dice.failed'));
    }
  };

  return {
    message,
    dismiss: () => setMessage(null),
    /** An ability check or saving throw: d20 plus the bonus. */
    check: (label: string, bonus: number, disadvantage = false) =>
      run(label, withBonus('1d20', bonus), true, disadvantage),
    attack: (a: DerivedAttack) =>
      run(
        `${a.name} ${t('combat.rollAttack')}`,
        [withBonus('1d20', a.attackBonus.value), ...a.attackBonusDice.map((d) => d.dice)].join('+'),
        true,
        a.disadvantage === true,
      ),
    /** Damage; `twoHanded` uses the two-handed die of a versatile weapon. */
    damage: (a: DerivedAttack, crit: boolean, twoHanded = false) => {
      const two = twoHanded && a.versatileDice && a.twoHanded ? a.twoHanded : null;
      return run(
        `${a.name} ${t(crit ? 'combat.rollCrit' : 'combat.rollDamage')}`,
        damageExpression(
          [
            two ? a.versatileDice! : a.damageDice,
            ...(two ?? a).damageBonusDice.map((d) => d.dice),
          ].join('+'),
          (two ?? a).damageBonus.value,
          crit,
        ),
        false,
      );
    },
  };
}
