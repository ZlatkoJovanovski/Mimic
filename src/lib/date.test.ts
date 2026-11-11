import { isValidIsoDate, todayIso } from './date';

describe('isValidIsoDate', () => {
  it('accepts real dates', () => {
    expect(isValidIsoDate('2026-03-14')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
  });

  it('rejects impossible dates and other formats', () => {
    for (const bad of [
      '2026-02-30',
      '2025-02-29',
      '2026-13-01',
      '2026-00-10',
      '14/03/2026',
      '2026-3-4',
      '',
      'today',
    ]) {
      expect(isValidIsoDate(bad)).toBe(false);
    }
  });
});

describe('todayIso', () => {
  it('formats the local date with leading zeros', () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(todayIso(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  });
});
