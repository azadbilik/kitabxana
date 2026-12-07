import { describe, expect, it } from 'vitest';
import { entryOf, partOf } from './search.service';

const work = (titleAz: string, collection = 'Dəli Kür') => ({ titleAz, collection: { titleAz: collection } });

describe('partOf', () => {
  it('names the longer work for a part titled by its place in it', () => {
    for (const t of ['1', '29', 'IV', 'Birinci hissə, 3', 'IV fəsil, 2', 'Birinci məclis', 'Üçüncü pərdə', 'Epiloq', 'Proloq'])
      expect(partOf(work(t))).toBe('Dəli Kür');
  });
  it('leaves a work with a title of its own alone', () => {
    for (const t of ['Ana dili', 'Kamança', 'Pərdələr arxasında gizli bir söz deyirəm sənə', 'Hissəmizə düşən'])
      expect(partOf(work(t, 'Şeirlər'))).toBeNull();
    expect(partOf({ titleAz: '1', collection: null })).toBeNull();
    expect(partOf(work('Dəli Kür'))).toBeNull();
  });
  it('names the book for any part of a book that is one work, whatever its title', () => {
    expect(partOf({ titleAz: 'Qaçış', collection: { titleAz: 'Əclafların qanunu', isWhole: true } })).toBe('Əclafların qanunu');
  });
});

describe('entryOf', () => {
  it('makes the parts of a book that is one work one result, other works their own', () => {
    expect(entryOf({ id: 'w1', authorId: 'a', collection: { id: 'c1', isWhole: true } })).toBe('book:c1');
    expect(entryOf({ id: 'w2', authorId: 'a', collection: { id: 'c2', isWhole: false } })).toBe('w2');
    expect(entryOf({ id: 'w3', authorId: 'a', collection: null })).toBe('w3');
  });
  it('makes the volumes of a numbered edition of whole books one result', () => {
    const sets = new Map([['c1', 'seyahetname'], ['c2', 'eserleri']]);
    expect(entryOf({ id: 'w1', authorId: 'a', collection: { id: 'c1', isWhole: true } }, sets)).toBe('set:a:seyahetname');
    // A volume of separate poems keeps them separate results
    expect(entryOf({ id: 'w2', authorId: 'a', collection: { id: 'c2', isWhole: false } }, sets)).toBe('w2');
  });
});
