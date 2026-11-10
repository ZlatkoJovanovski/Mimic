import { refLabel } from './ref-label';

describe('refLabel', () => {
  it('turns refs into readable labels', () => {
    expect(refLabel('srd:half-elf')).toBe('Half Elf');
    expect(refLabel('srd:wizard')).toBe('Wizard');
    expect(refLabel('srd:tob-2023:abominable-beauty')).toBe('Abominable Beauty');
    expect(refLabel('hb:abc')).toBe('Abc');
    expect(refLabel(null)).toBe('');
  });
});
