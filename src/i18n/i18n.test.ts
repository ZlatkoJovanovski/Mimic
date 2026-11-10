import { i18n } from './index';

describe('i18n', () => {
  it('returns English strings', () => {
    expect(i18n.t('tabs.characters', { lng: 'en' })).toBe('Characters');
  });

  it('falls back to English when the locale has no translation', () => {
    expect(i18n.t('tabs.characters', { lng: 'mk' })).toBe('Characters');
  });

  it('returns the key for unknown keys', () => {
    expect(i18n.t('does.not.exist')).toBe('does.not.exist');
  });
});
