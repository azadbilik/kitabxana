import type { BookSummary } from './api';
import type { ShelfBook } from '@/components/works/Shelf';
import { localized } from './locale';
import { localePath } from './i18n';
import { setTitle, volumeOf, type VolumeSet } from './volume-sets';

/** Books on Russian and English pages are only those with a title in that language */
export function titledIn(locale: string): 'ru' | 'en' | undefined {
  return locale === 'ru' || locale === 'en' ? locale : undefined;
}

/**
 * A collection from GET /collections as a shelf item; one that stands for a numbered edition
 * (`set`, asked for with `sets`) opens the page of its volumes and is counted by `setNote`
 */
export function shelfBook(
  book: BookSummary,
  locale: string,
  { kind, note, setNote }: {
    kind?: (genre: string) => string;
    note?: (book: BookSummary) => string;
    setNote?: (set: NonNullable<BookSummary['set']>) => string;
  } = {},
): ShelfBook {
  const author = localized(book.author, 'name', locale) ?? book.author.nameAz;
  if (book.set) {
    const own = locale === 'ru' ? book.titleRu : locale === 'en' ? book.titleEn : null;
    return {
      href: localePath(locale, `/authors/${book.author.slug}/sets/${book.set.key}`),
      title: (own && volumeOf(own)?.base) || book.set.base,
      author,
      seed: book.id,
      originalLang: book.originalLang,
      kind: book.set.genre ? kind?.(book.set.genre) : undefined,
      note: setNote?.(book.set),
    };
  }
  return {
    href: localePath(locale, `/collections/${book.slug}`),
    title: localized(book, 'title', locale) ?? book.titleAz,
    author,
    seed: book.id,
    originalLang: book.originalLang,
    kind: kind?.(book.genre),
    note: note?.(book),
  };
}

/**
 * The count under a book: its works; a novel's or a masnavi's chapters (isWhole); a play's acts,
 * tableaux or parts (`parts`). `t` is the 'home' translator
 */
export function bookCount(
  t: (key: any, values: { count: number }) => string,
  b: Pick<BookSummary, 'workCount' | 'isWhole' | 'parts'>,
  workCount = b.workCount,
): string {
  if (b.parts) return t(`play_${b.parts.unit}`, { count: b.parts.count });
  return t(b.isWhole ? 'chapter_count' : 'work_count', { count: workCount });
}

/** A book that is one work in parts, as GET /works?books=whole hands it with its first part */
export type ListedBook = Pick<BookSummary, 'slug' | 'titleAz' | 'titleRu' | 'titleEn' | 'workCount' | 'isWhole' | 'parts'> & {
  wordCount: number;
};

/**
 * A row of a works list as its card shows it: the work, or the book its first part stands for
 * (link, title, parts in place of the verse form, the whole book's reading length)
 */
export function listedEntry(
  work: { slug: string; titleAz: string; titleRu: string | null; titleEn: string | null; wordCount?: number; book?: ListedBook },
  locale: string,
  t: (key: any, values: { count: number }) => string,
) {
  const { book } = work;
  if (!book) {
    return { href: localePath(locale, `/works/${work.slug}`), title: localized(work, 'title', locale) ?? work.titleAz, parts: null, words: work.wordCount };
  }
  return {
    href: localePath(locale, `/collections/${book.slug}`),
    title: localized(book, 'title', locale) ?? book.titleAz,
    parts: bookCount(t, book),
    words: book.wordCount,
  };
}

/** A numbered edition as one shelf item, opening the page of its volumes */
export function setShelfBook<B extends { id: string; titleAz: string; titleRu?: string | null; titleEn?: string | null; genre: string; originalLang: string | null }>(
  set: VolumeSet<B>,
  { locale, authorSlug, authorName, genre, t }: {
    locale: string;
    authorSlug: string;
    authorName: string;
    genre: (genre: string) => string | undefined;
    /** The 'home' translator */
    t: (key: any, values: { count: number }) => string;
  },
): ShelfBook {
  const first = set.volumes[0].book;
  const genres = new Set(set.volumes.map((v) => v.book.genre));
  return {
    href: localePath(locale, `/authors/${authorSlug}/sets/${set.key}`),
    title: setTitle(set, locale),
    author: authorName,
    seed: first.id,
    originalLang: first.originalLang,
    kind: genres.size === 1 ? genre(first.genre) : undefined,
    note: t(set.unit === 'volume' ? 'set_volume' : 'set_part', { count: set.count }),
  };
}
