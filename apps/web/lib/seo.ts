import type { Metadata } from 'next';
import { locales, defaultLocale, localePath } from './i18n';

export const SITE_NAME = 'Kitabxana.az';
// Server-only and read at runtime, so one image works for any domain.
export const SITE_URL = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

const ogLocales: Record<string, string> = { az: 'az_AZ', ru: 'ru_RU', en: 'en_US' };

/**
 * Canonical + hreflang links for a locale-less path such as `/works/foo`. `listed` limits
 * hreflang to the locales with text of their own (see workLocales); all by default.
 */
export function alternates(locale: string, path = '', listed: readonly string[] = locales): Metadata['alternates'] {
  return {
    canonical: localePath(locale, path),
    languages: {
      ...Object.fromEntries(listed.map((l) => [l, localePath(l, path)])),
      'x-default': localePath(defaultLocale, path),
    },
  };
}

interface PageMeta {
  locale: string;
  path: string;
  title?: string;
  description?: string;
  type?: 'website' | 'article' | 'profile';
  /** Skip the "%s | Kitabxana.az" template (home page). */
  absoluteTitle?: boolean;
  /**
   * Share images. Defaults to the locale's site card, because setting openGraph
   * here drops the parent's file-based image. Pass `false` for routes with their
   * own opengraph-image file, otherwise this would override it.
   */
  images?: string[] | false;
  /** Locales to list in hreflang; all when absent */
  hreflang?: readonly string[];
  /** Keep the page out of the index but let crawlers follow its links */
  noindex?: boolean;
}

export function pageMetadata({
  locale, path, title, description, type = 'website', absoluteTitle, images, hreflang, noindex,
}: PageMeta): Metadata {
  return {
    ...(title && { title: absoluteTitle ? { absolute: title } : title }),
    description,
    ...(noindex && { robots: { index: false, follow: true } }),
    alternates: alternates(locale, path, hreflang),
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: ogLocales[locale],
      alternateLocale: locales.filter((l) => l !== locale).map((l) => ogLocales[l]),
      url: localePath(locale, path),
      title,
      description,
      ...(images !== false && {
        images: images ?? [{ url: `/${locale}/opengraph-image`, width: 1200, height: 630, alt: SITE_NAME }],
      }),
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

const PAGE_WORD: Record<string, [letter: string, page: string]> = {
  az: ['hərfi', 'səhifə'],
  ru: ['буква', 'страница'],
  en: ['letter', 'page'],
};

/**
 * A list page's title or description with its letter filter and page number, so that
 * "Şairlər", "Şairlər — A hərfi" and "Şairlər — səhifə 2" don't share one title.
 */
export function listingLabel(
  base: string,
  locale: string,
  { letter, page }: { letter?: string; page?: string | number },
): string {
  const [letterWord, pageWord] = PAGE_WORD[locale] ?? PAGE_WORD.az;
  const n = Number(page) || 1;
  return [
    base,
    letter && (locale === 'az' ? `${letter} ${letterWord}` : `${letterWord} ${letter}`),
    n > 1 && `${pageWord} ${n}`,
  ].filter(Boolean).join(' — ');
}

/** Room for a page's own title: search results cut at ~70 characters and the layout adds " | Kitabxana.az" */
const TITLE_BUDGET = 70 - ' | Kitabxana.az'.length;

/**
 * A title whose `main` part is cut at a word (with "…") so that `main + tail` fits search results.
 * The tail (number, page, author) is kept whole; the page's heading is unaffected.
 */
export function fitTitle(main: string, tail = '', max = TITLE_BUDGET): string {
  const room = Math.max(max - tail.length, 24);
  if (main.length <= room) return main + tail;
  const cut = main.slice(0, room - 1);
  const atWord = cut.lastIndexOf(' ') > room * 0.5 ? cut.slice(0, cut.lastIndexOf(' ')) : cut;
  return `${atWord.replace(/[\s,.;:—–-]+$/, '')}…${tail}`;
}

const sameTitle = (a: string, b: string) => {
  const bare = (s: string) => s.toLocaleLowerCase('az').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return bare(a) === bare(b);
};

/** A part's own name is kept whole up to this length, and its book's name cut no shorter than BOOK_MIN */
const PART_MAX = 44;
const BOOK_MIN = 18;

/**
 * The page title of a work that is a part of a book: "Birinci məclis · Ac həriflər — Nəcəf bəy Vəzirov"
 * (one playwright may have a dozen first acts). When it runs long the book's name is cut before the
 * part's: "Birinci hissə, on birinci fəsil" without its end is every chapter of the book. The book is
 * left out when the part's own name has it.
 */
export function partTitle(part: string, bookTitle: string | null | undefined, tail: string): string {
  if (!bookTitle || part.toLocaleLowerCase('az').includes(bookTitle.toLocaleLowerCase('az'))) return fitTitle(part, tail);
  const name = fitTitle(part, '', PART_MAX);
  const book = fitTitle(bookTitle, '', Math.max(TITLE_BUDGET - name.length - tail.length - 3, BOOK_MIN));
  return `${name} · ${book}${tail}`;
}

const BOOK_WORD: Record<string, string> = { az: 'kitab', ru: 'книга', en: 'book' };

/** A book's page title: "Böyük məhəbbət (kitab)" when a work in it has the book's own name, so the two pages differ */
export function bookPageTitle(title: string, workTitles: (string | null | undefined)[], locale: string): string {
  return workTitles.some((w) => w && sameTitle(w, title)) ? `${title} (${BOOK_WORD[locale] ?? BOOK_WORD.az})` : title;
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };

/** Lines of plain text from markdown or HTML, with markup and blank lines dropped. */
export function plainLines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .replace(/<\/(p|div|h\d|li)>|<br\s*\/?>/gi, '\n')
    .replace(/<sup>\s*[\d–-]+\s*<\/sup>/gi, '') // footnote numbers
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => entities[e])
    .replace(/[#*_>`]/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Short description: poems keep their line breaks as " / ", prose is joined with spaces. */
export function excerpt(text: string | null | undefined, { poem = false, max = 160 } = {}): string | undefined {
  const joined = plainLines(text).join(poem ? ' / ' : ' ');
  if (!joined) return undefined;
  if (joined.length <= max) return joined;
  const cut = joined.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ') > max * 0.6 ? cut.lastIndexOf(' ') : max).replace(/[\s/,.;:]+$/, '')}…`;
}

export function yearRange(from?: number | null, to?: number | null): string | undefined {
  if (!from && !to) return undefined;
  return [from ?? '?', to ?? '?'].join('–');
}

// ── Structured data (schema.org JSON-LD) ──────────────────────

/** BCP 47 tags for the work languages */
export const LANGUAGE_TAGS: Record<string, string> = {
  AZ_LATIN: 'az',
  AZ_ARABIC: 'az-Arab',
  AZ_CYRILLIC: 'az-Cyrl',
  FA: 'fa',
  AR: 'ar',
  RU: 'ru',
  EN: 'en',
  TR: 'tr',
  DE: 'de',
  XCL: 'xcl',
  OTK: 'otk',
};

/** A BreadcrumbList; the last crumb is the page itself and needs no URL */
export function breadcrumbLd(crumbs: { name: string; path?: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      ...(c.path && { item: `${SITE_URL}${c.path}` }),
    })),
  };
}

/** Links that identify an author elsewhere: their Wikidata item */
export function sameAs(author: { wikidataId?: string | null }): string[] | undefined {
  return author.wikidataId ? [`https://www.wikidata.org/wiki/${author.wikidataId}`] : undefined;
}

/** The site itself, the publisher of every page */
export const publisherLd = { '@type': 'Organization', name: SITE_NAME, url: SITE_URL };
