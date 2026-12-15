import { describe, expect, it } from 'vitest';
import { aboutAuthor, contentsPage, contentsSummary } from './collections.service';

describe("a long book's contents, a page at a time", () => {
  it('gives a book of up to 600 parts whole, and any book when no page is asked for', () => {
    expect(contentsPage(600, 1)).toBeNull();
    expect(contentsPage(6995, undefined)).toBeNull();
  });
  it('keeps the page within the book', () => {
    expect(contentsPage(601, 1)).toEqual({ page: 1, pages: 3, start: 0, end: 300 });
    expect(contentsPage(601, 99)).toEqual({ page: 3, pages: 3, start: 600, end: 601 });
  });
  it('sums up the whole book', () => {
    const w = (id: string, genre: string, wordCount: number, year: number | null = null) => ({ id, slug: `s-${id}`, genre, form: null, year, wordCount });
    expect(contentsSummary([w('a', 'POEM', 10), w('b', 'POEM', 5), w('c', 'PROSE', 7, 1900)])).toEqual({
      total: 3,
      first: { id: 'a', slug: 's-a' },
      words: { POEM: 15, PROSE: 7 },
      kinds: [{ genre: 'POEM', form: null, year: null }, { genre: 'PROSE', form: null, year: 1900 }],
    });
  });
});

describe("the start of an author's biography", () => {
  it('is plain text ending with a whole sentence, not at an initial', () => {
    const bio = `## Həyatı\n\n**M. F. Axundov** [Şəkidə](https://x) doğulub. ${'Uzun cümlə burada davam edir. '.repeat(18)}Sonra M. F. ${'a'.repeat(200)}`;
    const about = aboutAuthor(bio)!;
    expect(about.startsWith('M. F. Axundov Şəkidə doğulub.')).toBe(true);
    expect(about.endsWith('davam edir.')).toBe(true);
    expect(about.length).toBeLessThanOrEqual(600);
  });
  it('is nothing without a biography', () => {
    expect(aboutAuthor(null)).toBeNull();
  });
});
