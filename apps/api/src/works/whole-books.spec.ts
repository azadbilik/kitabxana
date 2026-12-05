import { describe, expect, it } from 'vitest';
import { wholeBooks } from './whole-books';
import { readingBandOf } from './reading-time';

describe('wholeBooks', () => {
  it('takes the first part in book order and adds up the parts', () => {
    const books = wholeBooks([
      { id: 'c', collectionId: 'n', order: 3, wordCount: 100, genre: 'PROSE' },
      { id: 'a', collectionId: 'n', order: 1, wordCount: 200, genre: 'PROSE' },
      { id: 'b', collectionId: 'n', order: 2, wordCount: 300, genre: 'PROSE' },
      { id: 'x', collectionId: 'p', order: null, wordCount: 50, genre: 'PLAY' },
    ]);
    expect(books).toEqual([
      { collectionId: 'n', firstId: 'a', parts: 3, wordCount: 600, genre: 'PROSE' },
      { collectionId: 'p', firstId: 'x', parts: 1, wordCount: 50, genre: 'PLAY' },
    ]);
  });
});

describe('readingBandOf', () => {
  it('uses the list bands: prose at 180 wpm, verse at 120', () => {
    expect(readingBandOf(0, 'PROSE')).toBeNull();
    expect(readingBandOf(900, 'PROSE')).toBe('short');
    expect(readingBandOf(1000, 'PROSE')).toBe('medium');
    expect(readingBandOf(60 * 180, 'PROSE')).toBe('book');
    expect(readingBandOf(60 * 120, 'POEM')).toBe('book');
    expect(readingBandOf(20 * 120, 'POEM')).toBe('long');
  });
});
