import { describe, expect, it } from 'vitest';
import { bookPageTitle, partTitle } from './seo';

describe('page titles that tell a book from its works', () => {
  it('names the book after a part', () => {
    expect(partTitle('Birinci məclis', 'Ac həriflər', ' — Nəcəf bəy Vəzirov')).toBe('Birinci məclis · Ac həriflər — Nəcəf bəy Vəzirov');
  });
  it('cuts the book before the part', () => {
    expect(partTitle('Birinci hissə, on birinci fəsil', 'Əfsanəsiz illər haqqında uzun roman', ' — Əlibala Hacızadə')).toBe(
      'Birinci hissə, on birinci fəsil · Əfsanəsiz illər… — Əlibala Hacızadə',
    );
  });
  it('leaves the book out when the part names it, or there is none', () => {
    expect(partTitle('Ac həriflər. Birinci məclis', 'Ac həriflər', ' — V')).toBe('Ac həriflər. Birinci məclis — V');
    expect(partTitle('İblis', 'İBLİS', ' — C')).toBe('İblis — C');
    expect(partTitle('Birinci məclis', null, ' — V')).toBe('Birinci məclis — V');
  });
  it('marks a book that shares its name with a work in it', () => {
    expect(bookPageTitle('Böyük məhəbbət', ['Böyük məhəbbət'], 'az')).toBe('Böyük məhəbbət (kitab)');
    expect(bookPageTitle('«İblis»', ['Ön söz', 'İblis'], 'ru')).toBe('«İblis» (книга)');
    expect(bookPageTitle('Seçilmiş əsərləri', ['İblis', null], 'az')).toBe('Seçilmiş əsərləri');
  });
});
