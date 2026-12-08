import { describe, expect, it } from 'vitest';
import { playParts } from './parts';

describe('playParts', () => {
  it('counts acts, not the cast list', () => {
    expect(playParts(['Afət', 'Birinci pərdə', 'İkinci pərdə', 'Üçüncü pərdə', 'Dördüncü pərdə'])).toEqual({ unit: 'act', count: 4 });
  });
  it('reads məclis, şəkil and hissə', () => {
    expect(playParts(['Ölülər', 'Birinci məclis', 'İkinci məclis'])).toEqual({ unit: 'majlis', count: 2 });
    expect(playParts(['Şairin yuxusu', 'I şəkil', 'Iı şəkil', 'Iıı şəkil'])).toEqual({ unit: 'tableau', count: 3 });
    expect(playParts(['O, məni sevir…', 'Proloq', 'Birinci hissə', 'İkinci hissə', 'Epiloq'])).toEqual({ unit: 'part', count: 2 });
  });
  it('counts a split act once, by the word that heads the title', () => {
    expect(
      playParts(['Dağılan tifaq', 'Birinci məclis', 'İkinci məclis', 'Üçüncü məclis, birinci pərdə', 'Üçüncü məclis, ikinci pərdə', 'Dördüncü məclis']),
    ).toEqual({ unit: 'majlis', count: 4 });
  });
  it('counts every part when none is named by a unit', () => {
    expect(playParts(['Bisət', 'Dəvət', 'Hicrət', 'Nüsrət'])).toEqual({ unit: 'part', count: 4 });
  });
});
