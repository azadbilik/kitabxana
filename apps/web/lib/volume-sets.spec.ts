import { describe, expect, it } from 'vitest';
import { findSet, groupVolumes, setKey, volumeOf } from './volume-sets';

describe('volumeOf', () => {
  it('reads Roman and spelt-out numbers', () => {
    expect(volumeOf('Əsərləri, I cild')).toEqual({ base: 'Əsərləri', n: 1, unit: 'volume', label: 'I cild' });
    expect(volumeOf('Əsərləri, XII cild: müsahibələr')).toMatchObject({ base: 'Əsərləri', n: 12, label: 'XII cild: müsahibələr' });
    expect(volumeOf('İbrahim bəyin səyahətnaməsi. Üçüncü cild')).toMatchObject({ base: 'İbrahim bəyin səyahətnaməsi', n: 3 });
    expect(volumeOf('Seçilməmiş əsərlər. II cild. Hekayələr')).toMatchObject({ base: 'Seçilməmiş əsərlər', n: 2 });
    expect(volumeOf('Ata. IV qapı')).toMatchObject({ base: 'Ata', n: 4, unit: 'part' });
    expect(volumeOf('Ata. XXXIV qapı')).toMatchObject({ n: 34 });
  });

  it('leaves out how many volumes the edition has', () => {
    expect(volumeOf('Seçilmiş əsərləri. Beş cilddə. III cild')).toMatchObject({ base: 'Seçilmiş əsərləri', n: 3 });
  });

  it('is null for a book that is no volume', () => {
    expect(volumeOf('Anamın kitabı')).toBeNull();
    expect(volumeOf('Kitabi-Dədə Qorqud')).toBeNull();
    expect(volumeOf('Hekayələr')).toBeNull();
    expect(volumeOf('Şeirlər, yeni cild')).toBeNull();
  });
});

describe('setKey', () => {
  it('folds Azerbaijani letters', () => {
    expect(setKey('Əsərləri')).toBe('eserleri');
    expect(setKey('İbrahim bəyin səyahətnaməsi')).toBe('ibrahim-beyin-seyahetnamesi');
  });
});

describe('groupVolumes', () => {
  const book = (titleAz: string) => ({ titleAz });

  it('folds two or more volumes into one entry where the first stood', () => {
    const books = ['Hekayələr', 'Əsərləri, II cild', 'Əsərləri, I cild', 'Şeirlər', 'Əsərləri, XII cild: məktublar', 'Əsərləri, XII cild: müsahibələr'].map(book);
    const entries = groupVolumes(books);
    expect(entries).toHaveLength(3);
    expect(entries[0]).toEqual({ book: books[0] });
    const first = entries[1];
    expect('set' in first && first.set.volumes.map((v) => v.book.titleAz)).toEqual([
      'Əsərləri, I cild',
      'Əsərləri, II cild',
      'Əsərləri, XII cild: məktublar',
      'Əsərləri, XII cild: müsahibələr',
    ]);
    expect('set' in first && first.set.count).toBe(3);
    expect(entries[2]).toEqual({ book: books[3] });
  });

  it('keeps a lone volume a book', () => {
    const books = [book('Mahnılar. İkinci hissə'), book('Dumanlı Təbriz')];
    expect(groupVolumes(books)).toEqual(books.map((b) => ({ book: b })));
  });

  it('takes the book titled by the name alone as the first volume', () => {
    const books = ['Dumanlı Təbriz', 'Qılınc və qələm', 'Qılınc və qələm. İkinci hissə'].map(book);
    const entries = groupVolumes(books);
    expect(entries).toHaveLength(2);
    const set = 'set' in entries[1] ? entries[1].set : undefined;
    expect(set?.volumes.map((v) => v.volume.n)).toEqual([1, 2]);
    expect(set?.count).toBe(2);
  });

  it('takes a foreword and an introduction in front of the numbered volumes', () => {
    const books = ['Ata. Müəllifdən', 'Ata. Giriş', 'Ata. I qapı', 'Ata. II qapı', 'Atalar sözü'].map(book);
    const entries = groupVolumes(books);
    expect(entries).toHaveLength(2);
    const set = 'set' in entries[0] ? entries[0].set : undefined;
    expect(set?.volumes.map((v) => v.volume.label)).toEqual(['Müəllifdən', 'Giriş', 'I qapı', 'II qapı']);
    expect(set?.count).toBe(2);
  });

  it('finds a set by its key', () => {
    const books = ['Ata. I qapı', 'Ata. II qapı'].map(book);
    expect(findSet(books, 'ata')?.count).toBe(2);
    expect(findSet(books, 'eserleri')).toBeUndefined();
  });
});
