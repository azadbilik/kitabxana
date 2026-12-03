import type { BookSummary } from './api';
import type { ShelfBook } from '@/components/works/Shelf';
import { localized } from './locale';
import { localePath } from './i18n';

/** Books on Russian and English pages are only those with a title in that language */
export function titledIn(locale: string): 'ru' | 'en' | undefined {
  return locale === 'ru' || locale === 'en' ? locale : undefined;
}

/** A collection from GET /collections as a shelf item */
export function shelfBook(
  book: BookSummary,
  locale: string,
  { kind, note }: { kind?: (genre: string) => string; note?: (book: BookSummary) => string } = {},
): ShelfBook {
  return {
    href: localePath(locale, `/collections/${book.slug}`),
    title: localized(book, 'title', locale) ?? book.titleAz,
    author: localized(book.author, 'name', locale) ?? book.author.nameAz,
    seed: book.id,
    originalLang: book.originalLang,
    kind: kind?.(book.genre),
    note: note?.(book),
  };
}

/**
 * The count under a book: its works; a novel's or a masnavi's chapters (isWhole); a play's acts,
 * scenes or parts (`parts`). `t` is the 'home' translator
 */
export function bookCount(
  t: (key: any, values: { count: number }) => string,
  b: Pick<BookSummary, 'workCount' | 'isWhole' | 'parts'>,
  workCount = b.workCount,
): string {
  if (b.parts) return t(`play_${b.parts.unit}`, { count: b.parts.count });
  return t(b.isWhole ? 'chapter_count' : 'work_count', { count: workCount });
}
