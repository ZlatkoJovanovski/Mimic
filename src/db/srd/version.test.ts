import { needsSrdImport } from './version';

describe('needsSrdImport', () => {
  it('imports when there is no database or no version', () => {
    expect(needsSrdImport(null, 1)).toBe(true);
    expect(needsSrdImport({ version: null }, 1)).toBe(true);
    expect(needsSrdImport({ version: Number.NaN }, 1)).toBe(true);
  });

  it('imports when the device copy is older', () => {
    expect(needsSrdImport({ version: 1 }, 2)).toBe(true);
  });

  it('keeps the existing copy when it is current or newer', () => {
    expect(needsSrdImport({ version: 2 }, 2)).toBe(false);
    expect(needsSrdImport({ version: 3 }, 2)).toBe(false);
  });
});
