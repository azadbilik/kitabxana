import { api } from './api';
import { localePath } from './i18n';
import { findSet, setKey, setTitle, volumeOf } from './volume-sets';

/**
 * The numbered edition a book is a volume of, as a breadcrumb step (Authors › author › set ›
 * volume), or undefined. Only a title that reads as a volume costs a look at the author's books
 */
export async function bookSet(book: { titleAz: string }, authorSlug: string, locale: string) {
  const volume = volumeOf(book.titleAz);
  if (!volume) return undefined;
  const set = await api
    .getAuthorPage(authorSlug)
    .then((a) => findSet(a.collections, setKey(volume.base)))
    .catch(() => undefined);
  return set && { name: setTitle(set, locale), path: localePath(locale, `/authors/${authorSlug}/sets/${set.key}`) };
}
