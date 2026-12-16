import { describe, expect, it } from 'vitest';
import { azAttrs, scriptAttrs } from './script';

describe('azAttrs', () => {
  it('marks Latin text with Azerbaijani letters', () => {
    expect(azAttrs('Leyli və Məcnun')).toEqual({ lang: 'az' });
    expect(azAttrs('Bildiriş')).toEqual({ lang: 'az' });
  });

  it('leaves English, Russian and empty text to the page', () => {
    expect(azAttrs('The Seven Beauties')).toEqual({});
    expect(azAttrs('Газель 7')).toEqual({});
    expect(azAttrs('«Leyli və Məcnun» — поэма')).toEqual({});
    expect(azAttrs(null)).toEqual({});
  });

  it('does not take a Turkish work for an Azerbaijani one', () => {
    expect(azAttrs('Doğu ışığı', 'TR')).toEqual({ lang: 'tr' });
  });
});

describe('scriptAttrs', () => {
  it('gives Arabic-script text its language and direction', () => {
    expect(scriptAttrs('شمارهٔ ۷', 'FA')).toEqual({ lang: 'fa', dir: 'rtl' });
    expect(scriptAttrs('غزل', 'AZ_ARABIC')).toEqual({ lang: 'az-Arab', dir: 'rtl' });
  });

  it('marks an Azerbaijani title, whatever the original is in', () => {
    expect(scriptAttrs('Xosrov və Şirin', 'FA')).toEqual({ lang: 'az' });
  });
});
