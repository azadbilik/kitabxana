import { EXCERPT_TITLE, isGenericTitle } from '@irs-az/shared';

/** A varied shelf of `take` books is read this many times `take` at a go, and at most this many goes */
export const VARIED_WINDOW = 4;
export const VARIED_READS = 6;

/** Books of one title that came into the library within this many days of each other are one import */
const ONE_IMPORT_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

/**
 * A varied shelf. An anthology comes into the library as dozens of books with one title, each
 * another poet's pages of it («Riyazül-aşiqin»dən, «Təzkireyi-Nəvvab»), and would fill the shelf
 * of new books alone: only the first of them in the order stays.
 *
 * Which books are one anthology: a title that says so («…»dən), or any title that is not a kind
 * of writing («Şeirlər», «Divan»: different books by different poets) borne by books that came
 * in within a week of each other. Two poets' «Leyli və Məcnun», added months apart, both stay
 */
export function oneOfEachAnthology<T extends { titleAz: string; createdAt: Date | string }>(books: T[], take: number): T[] {
  const kept: T[] = [];
  const first = new Map<string, number>();
  for (const book of books) {
    const title = book.titleAz.trim();
    const at = new Date(book.createdAt).getTime();
    const before = first.get(title);
    if (before !== undefined) {
      if (EXCERPT_TITLE.test(title)) continue;
      if (!isGenericTitle(title) && Math.abs(before - at) <= ONE_IMPORT_DAYS * DAY) continue;
    } else {
      first.set(title, at);
    }
    kept.push(book);
    if (kept.length === take) break;
  }
  return kept;
}
