/**
 * A book that is one work in parts (Collection.isWhole: a novel by chapter, a play by act) is
 * one entry in the works list. Its first part stands for it there: the list filters and sorts
 * that row, and the card shows the book. Pure helpers, so the rules can be tested alone.
 */

export interface Part {
  id: string;
  collectionId: string;
  order: number | null;
  wordCount: number;
  genre: string;
}

export interface WholeBook {
  collectionId: string;
  /** The part that stands for the book in the list: the first in book order */
  firstId: string;
  parts: number;
  wordCount: number;
  genre: string;
}

/** Each book's first part, part count and total words, from all its visible parts */
export function wholeBooks(parts: Part[]): WholeBook[] {
  const books = new Map<string, WholeBook & { firstOrder: number }>();
  for (const p of parts) {
    const order = p.order ?? Number.MAX_SAFE_INTEGER;
    const b = books.get(p.collectionId);
    if (!b) {
      books.set(p.collectionId, {
        collectionId: p.collectionId,
        firstId: p.id,
        firstOrder: order,
        parts: 1,
        wordCount: p.wordCount,
        genre: p.genre,
      });
      continue;
    }
    b.parts++;
    b.wordCount += p.wordCount;
    if (order < b.firstOrder || (order === b.firstOrder && p.id < b.firstId)) {
      b.firstId = p.id;
      b.firstOrder = order;
      b.genre = p.genre;
    }
  }
  return [...books.values()].map(({ firstOrder: _, ...b }) => b);
}
