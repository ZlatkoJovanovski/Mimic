export type Coin = 'cp' | 'sp' | 'ep' | 'gp' | 'pp';
export type Purse = Record<Coin, number>;

/** Value of each coin in copper pieces. */
export const COIN_VALUE: Record<Coin, number> = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 };
const ASCENDING: Coin[] = ['cp', 'sp', 'ep', 'gp', 'pp'];

export const emptyPurse = (): Purse => ({ cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 });

export const toCp = (p: Partial<Purse>): number =>
  ASCENDING.reduce((sum, c) => sum + (p[c] ?? 0) * COIN_VALUE[c], 0);

/** Coins worth `cp` copper using the fewest coins. Electrum is skipped unless asked for. */
export function fromCp(cp: number, opts: { useElectrum?: boolean } = {}): Purse {
  const purse = emptyPurse();
  let left = Math.max(0, Math.floor(cp));
  for (const c of [...ASCENDING].reverse()) {
    if (c === 'ep' && !opts.useElectrum) continue;
    purse[c] = Math.floor(left / COIN_VALUE[c]);
    left -= purse[c] * COIN_VALUE[c];
  }
  return purse;
}

export const canAfford = (p: Partial<Purse>, costCp: number): boolean => toCp(p) >= costCp;

/**
 * Pay `costCp`, spending small coins first and making change from the smallest coin that covers
 * any remainder. Returns null when the purse is too poor.
 */
export function pay(purse: Purse, costCp: number): Purse | null {
  if (costCp < 0 || toCp(purse) < costCp) return null;
  const next: Purse = { ...purse };
  let need = costCp;

  for (const c of ASCENDING) {
    const use = Math.min(next[c], Math.floor(need / COIN_VALUE[c]));
    next[c] -= use;
    need -= use * COIN_VALUE[c];
  }
  if (need === 0) return next;

  // Invariant: any coin still in the purse is worth more than `need` (smaller ones were spent above
  // as far as they would go), and one exists because the purse covers the cost.
  const cover = ASCENDING.find((c) => next[c] > 0 && COIN_VALUE[c] >= need) as Coin;
  next[cover] -= 1;
  const change = fromCp(COIN_VALUE[cover] - need);
  for (const c of ASCENDING) next[c] += change[c];
  return next;
}

/** Exchange `amount` coins of one type for another at the standard rates. Null if not exact or too few. */
export function exchange(purse: Purse, from: Coin, to: Coin, amount: number): Purse | null {
  if (amount <= 0 || purse[from] < amount) return null;
  const value = amount * COIN_VALUE[from];
  if (value % COIN_VALUE[to] !== 0) return null;
  return { ...purse, [from]: purse[from] - amount, [to]: purse[to] + value / COIN_VALUE[to] };
}

/** "1 pp, 3 gp, 4 cp" for display; "0 cp" when empty. */
export function formatPurse(p: Partial<Purse>): string {
  const parts = [...ASCENDING]
    .reverse()
    .filter((c) => (p[c] ?? 0) > 0)
    .map((c) => `${p[c]} ${c}`);
  return parts.length > 0 ? parts.join(', ') : '0 cp';
}
