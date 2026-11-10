/** Experience points needed to reach each level (index 0 = level 1). */
export const XP_THRESHOLDS: readonly number[] = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000,
  195000, 225000, 265000, 305000, 355000,
];

export const MAX_LEVEL = 20;

/** Total XP required to reach a level (1-20). */
export function xpForLevel(level: number): number {
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL)
    throw new RangeError('level must be 1-20');
  return XP_THRESHOLDS[level - 1]!;
}

/** Character level for an XP total. */
export function levelForXp(xp: number): number {
  let level = 1;
  for (let l = 2; l <= MAX_LEVEL; l++) if (xp >= XP_THRESHOLDS[l - 1]!) level = l;
  return level;
}

export interface XpProgress {
  level: number;
  /** XP still needed for the next level, or null at level 20. */
  toNext: number | null;
  /** 0..1 progress inside the current level. */
  fraction: number;
}

export function xpProgress(xp: number): XpProgress {
  const level = levelForXp(xp);
  if (level === MAX_LEVEL) return { level, toNext: null, fraction: 1 };
  const start = xpForLevel(level);
  const end = xpForLevel(level + 1);
  return { level, toNext: end - xp, fraction: (xp - start) / (end - start) };
}
