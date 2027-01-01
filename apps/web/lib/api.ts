import type { TreeAuthor } from '@/lib/canon';
import { notFound, permanentRedirect } from 'next/navigation';
import { localePath } from '@/lib/i18n';

const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

// Server-side rendering talks to the API over the internal network (API_URL, read at
// runtime); the browser uses the public URL, which may be relative like `/api`.
const API_URL =
  typeof window === 'undefined' ? process.env.API_URL ?? PUBLIC_API_URL : PUBLIC_API_URL;

/** Link to an EPUB/TXT download (the browser fetches it straight from the public API) */
export function downloadUrl(path: string, format: 'epub' | 'txt') {
  return `${PUBLIC_API_URL}${path}/download?format=${format}`;
}

/** A scanned source book (PDF) served by the API, see ScansService */
/** A work or book as the tree's threads show it */
export interface BriefItem {
  id: string;
  slug: string;
  titleAz: string;
  titleRu: string | null;
  titleEn: string | null;
  author: { slug: string; nameAz: string; nameRu: string | null; nameEn: string | null } | null;
}

export interface Scan {
  key: string;
  bytes: number;
  /** PDF page the work starts on */
  page?: number;
  /** Just the pages of this work or collection (1-based, inclusive), with an estimated size */
  range?: { from: number; to: number; bytes: number };
}

/** Link to a scanned book: opened in the browser's PDF viewer (at a page), or saved — whole or a run of pages */
export function scanUrl(
  key: string,
  { page, download, range }: { page?: number; download?: boolean; range?: { from: number; to: number } } = {},
) {
  const url = `${PUBLIC_API_URL}/scans/${encodeURIComponent(key)}.pdf`;
  const query = [range && `pages=${range.from}-${range.to}`, download && 'download=1'].filter(Boolean).join('&');
  if (query) return `${url}?${query}`;
  return page ? `${url}#page=${page}` : url;
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

/** `.catch()` handler for detail pages: a missing entity renders the 404 page instead of a 500. */
export function notFoundOn404(err: unknown): never {
  if (err instanceof ApiError && err.status === 404) notFound();
  throw err;
}

interface FetchOptions extends RequestInit {
  token?: string;
}

const RETRY_AFTER_MS = [100, 400, 1500];

/**
 * A page's read from the API, tried again when the connection fails: a deploy swaps the
 * API's container, and a kept connection may be closed just as a request goes down it. An
 * answer, whatever its status, is final. Only on the server, and only reads.
 */
async function fetchAgain(url: string, init: RequestInit): Promise<Response> {
  const retry = typeof window === 'undefined' && (init.method ?? 'GET') === 'GET';
  for (let i = 0; ; i++) {
    try {
      // A signal makes React ask again: without one it hands back the render's first, failed, answer
      return await fetch(url, i ? { ...init, signal: init.signal ?? new AbortController().signal } : init);
    } catch (err) {
      if (!retry || init.signal?.aborted || i >= RETRY_AFTER_MS.length) throw err;
      await new Promise((r) => setTimeout(r, RETRY_AFTER_MS[i]));
    }
  }
}

async function fetcher<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const { token, ...init } = options;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...init.headers,
  };

  const res = await fetchAgain(`${API_URL}${path}`, { ...init, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(body.message ?? `API error: ${res.status}`, res.status);
  }

  return res.json();
}

const MINUTE = 60_000;
const SHARED_MAX = 300;
/** How long past its time an answer may still be shown while a fresh one is fetched */
const STALE_MS = 60 * MINUTE;
interface SharedEntry {
  value: Promise<unknown>;
  expires: number;
  /** The last good answer, and when it came */
  last?: { value: unknown; at: number };
  refreshing?: boolean;
}
const shared = new Map<string, SharedEntry>();

/**
 * Answers that are the same for every reader (shelves, lists, counts) are kept in the
 * server's memory for a few minutes, so a page render doesn't ask the API for them again.
 * Pages are dynamic, which switches Next's own fetch cache off. Once an answer's time is up
 * it is still given, for up to an hour, while a fresh one is fetched behind it: no reader
 * waits for the refresh. If a refresh fails, the last good answer stays. The browser always
 * fetches.
 */
function sharedGet<T>(path: string, ttlMs: number): Promise<T> {
  if (typeof window !== 'undefined') return fetcher<T>(path);
  const now = Date.now();
  const hit = shared.get(path);
  if (hit && (hit.expires > now || hit.refreshing)) return hit.value as Promise<T>;

  if (hit?.last && now - hit.last.at < ttlMs + STALE_MS) {
    hit.refreshing = true;
    fetcher<T>(path)
      .then(
        (v) => {
          hit.value = Promise.resolve(v);
          hit.last = { value: v, at: Date.now() };
          hit.expires = Date.now() + ttlMs;
        },
        (err) => {
          // Gone for good: the next reader gets the 404. Otherwise retry soon
          if (err instanceof ApiError && err.status === 404) shared.delete(path);
          else hit.expires = Date.now() + 15_000;
        },
      )
      .finally(() => {
        hit.refreshing = false;
      });
    return hit.value as Promise<T>;
  }

  const last = hit?.last;
  const entry: SharedEntry = { value: Promise.resolve(), expires: now + ttlMs, last };
  entry.value = fetcher<T>(path).then(
    (v) => {
      entry.last = { value: v, at: Date.now() };
      return v;
    },
    (err) => {
      // Retry soon, and meanwhile keep serving what we had
      entry.expires = Date.now() + 15_000;
      if (last !== undefined && !(err instanceof ApiError && err.status === 404)) return last.value as T;
      shared.delete(path);
      throw err;
    },
  );
  shared.delete(path);
  if (shared.size >= SHARED_MAX) shared.delete(shared.keys().next().value!);
  shared.set(path, entry);
  return entry.value as Promise<T>;
}

/**
 * Work for a reading page. A renamed work's old slug permanently redirects to the
 * new URL; an unknown slug renders the 404 page.
 */
export async function getWorkOrRedirect(slug: string, locale: string, suffix = '') {
  try {
    return await api.getWork(slug);
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 404)) throw err;
    const current = await api.resolveWork(slug).catch(() => null);
    if (current && current.slug !== slug) {
      permanentRedirect(localePath(locale, `/works/${encodeURIComponent(current.slug)}${suffix}`));
    }
    notFound();
  }
}

export const api = {
  // Authors
  getAuthors: (params?: URLSearchParams) =>
    sharedGet<any>(`/authors${params ? `?${params}` : ''}`, 5 * MINUTE),
  getAuthor: (slug: string) => fetcher(`/authors/${slug}`),
  /** The author page's own data: profile, books with counts, the first works outside any book */
  getAuthorPage: (slug: string) => fetcher<AuthorPage>(`/authors/${slug}?view=page`),
  /** Name, dates and portrait only */
  getAuthorBrief: (slug: string) => fetcher<AuthorBrief>(`/authors/${slug}?view=brief`),
  /** The genres and forms an author's works list has works in */
  getAuthorFilters: (slug: string) =>
    fetcher<{ genres: string[]; forms: string[] }>(`/works/filters?authorSlug=${encodeURIComponent(slug)}`),
  /** Poet of the week, picked so everything shown is in the reader's language */
  /** Every published author with a work count, for the literature tree */
  getAuthorTree: () => sharedGet<TreeAuthor[]>('/authors/tree', 10 * MINUTE),
  /** Ids and titles of the works and books the tree's threads stop at */
  getBrief: (works: string[], books: string[]) =>
    sharedGet<{ works: BriefItem[]; books: BriefItem[] }>(
      `/works/brief?works=${encodeURIComponent(works.join(','))}&books=${encodeURIComponent(books.join(','))}`, 10 * MINUTE),
  getFeaturedAuthor: (locale: string) => sharedGet<any>(`/authors/featured?lang=${locale}`, 10 * MINUTE),

  // Collections (the site's "books")
  /** With a locale, each work carries its first line and the opening comes translated where it can */
  getCollection: (slug: string, locale?: string, contents = 1) =>
    fetcher(`/collections/${slug}?contents=${contents}${locale && ['az', 'ru', 'en'].includes(locale) ? `&incipit=${locale}` : ''}`),
  /** Every part of a long book, whose page holds only the contents it shows; asked for by a signed-in reader's browser */
  getBookParts: (slug: string, locale: string) =>
    fetcher<{ id: string; slug: string; title: string }[]>(`/collections/${slug}/parts?incipit=${locale}`),
  getCollections: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v));
    return sharedGet<{ data: BookSummary[]; meta: PageMeta }>(`/collections${qs.size ? `?${qs}` : ''}`, 5 * MINUTE);
  },

  // Works
  getWorks: (params?: URLSearchParams) =>
    fetcher(`/works${params ? `?${params}` : ''}`),
  getWork: (slug: string) => fetcher(`/works/${slug}`),
  getRandomWork: (locale: string) => fetcher<{ slug: string }>(`/works/random?lang=${locale}`, { cache: 'no-store' }),
  getCatalog: () => sharedGet<Catalog>('/works/catalog', 10 * MINUTE),
  getPoemOfTheDay: (locale: string) => sharedGet<PoemOfTheDay>(`/works/daily?lang=${locale}`, 5 * MINUTE),
  resolveWork: (slug: string) => fetcher<{ slug: string }>(`/works/resolve/${slug}`),
  getMoreByAuthor: (slug: string, locale: string) =>
    fetcher<MoreWork[]>(`/works/${slug}/more?locale=${locale}`),
  getOtherPoets: (slug: string, locale: string) =>
    fetcher<{ theme: TagRef | null; similar?: boolean; works: OtherWork[] }>(`/works/${slug}/others?locale=${locale}`),
  getWorkNav: (slug: string) =>
    fetcher<{ prev: NavItem | null; next: NavItem | null }>(`/works/${slug}/nav`),

  // Tags
  getTags: () => sharedGet<TagSummary[]>('/tags', 10 * MINUTE),
  getTag: (slug: string) => sharedGet<TagDetail>(`/tags/${slug}`, 5 * MINUTE),

  // Translations
  getTranslations: (workId: string) => fetcher(`/translations/work/${workId}`),

  // Search
  search: (params: URLSearchParams) => fetcher<SearchResult>(`/search?${params}`),
  /** Authors and books matching by name or title, for the groups above the works */
  searchGroups: (q: string) => fetcher<SearchGroups>(`/search/groups?${new URLSearchParams({ q })}`),

  // Blog
  getBlogPosts: (params?: URLSearchParams) =>
    fetcher(`/blog${params ? `?${params}` : ''}`),
  getBlogPost: (slug: string) => fetcher(`/blog/${slug}`),

  // Public submissions (anonymous "Contribute" form)
  submitPublic: (data: PublicSubmission) =>
    fetcher<{ ok: true }>('/submissions/public', { method: 'POST', body: JSON.stringify(data) }),

  // Sitemap
  getSitemap: () =>
    sharedGet<SitemapEntries>('/sitemap', 30 * MINUTE),

  // Auth
  /** Which sign-in methods the server can complete; the same for every reader, so cacheable */
  getAuthProviders: () =>
    sharedGet<{ google: boolean; email: boolean }>('/auth/providers', 5 * MINUTE),
  login: (data: { email: string; password: string }) =>
    fetcher('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
};

export interface SearchHit {
  id: string;
  slug: string;
  titleAz: string;
  titleRu: string | null;
  titleEn: string | null;
  authorNameAz: string;
  authorNameRu: string | null;
  authorNameEn?: string | null;
  authorSlug: string;
  genre: string | null;
  form: string | null;
  year: number | null;
  lang: string;
  /** From the database, for the reading time (null when the work is gone since indexing) */
  wordCount?: number | null;
  /** HTML with <mark> around the matched words */
  /** The longer work this one is a part of, when its own title is only its place in it ("1", "Birinci məclis") */
  partOf?: string | null;
  _formatted?: { titleAz?: string; partOf?: string; authorNameAz?: string; body?: string | null };
}

export interface SearchFacets {
  authors: { slug: string; nameAz: string; nameRu: string | null; nameEn: string | null; count: number }[];
  genre: Record<string, number>;
  lang: Record<string, number>;
  /** Works with a translation; null while the index can't filter on it (before a reindex) */
  translated: number | null;
}

export interface SearchResult {
  hits: SearchHit[];
  estimatedTotalHits: number;
  /** Only when asked for with `facets=1`; absent from an older API */
  facets?: SearchFacets;
}

export interface SearchGroups {
  authors: { slug: string; nameAz: string; nameRu: string | null; nameEn: string | null; type: string; period: string | null }[];
  books: {
    id: string;
    slug: string;
    titleAz: string;
    titleRu: string | null;
    titleEn: string | null;
    titleFa: string | null;
    genre: string;
    author: { slug: string; nameAz: string; nameRu: string | null; nameEn: string | null };
  }[];
}

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** A collection as a shelf item: what a generated cover and its caption need */
export interface BookSummary {
  id: string;
  slug: string;
  titleAz: string;
  titleRu: string | null;
  titleEn: string | null;
  titleFa: string | null;
  genre: string;
  /** One work in parts (a novel by chapter): its count is of chapters */
  isWhole: boolean;
  /** A play in parts: its acts or scenes, counted by the parts' titles */
  parts?: { unit: 'act' | 'majlis' | 'scene' | 'part'; count: number };
  year: number | null;
  yearApprox: boolean;
  originalLang: string;
  createdAt: string;
  workCount: number;
  author: { slug: string; nameAz: string; nameRu: string | null; nameEn: string | null };
  /** With `sets`: this is the first volume of a numbered edition, which stands for the whole set */
  set?: { key: string; base: string; unit: 'volume' | 'part'; count: number; genre: string | null };
}

export interface AuthorBrief {
  slug: string;
  nameAz: string;
  nameRu: string | null;
  nameEn: string | null;
  bornYear: number | null;
  diedYear: number | null;
  type: string;
  period: string | null;
  portraitUrl: string | null;
}

/** A work as lists outside a book show it */
export interface WorkRef {
  id: string;
  slug: string;
  titleAz: string;
  titleRu: string | null;
  titleEn: string | null;
  genre: string;
  form: string | null;
  year: number | null;
  yearApprox: boolean;
  originalLang: string;
}

/** GET /authors/:slug?view=page */
export interface AuthorPage extends AuthorBrief {
  otherTypes: AuthorBrief['type'][];
  id: string;
  bornYearApprox: boolean;
  diedYearApprox: boolean;
  /** Died before this year, when no death year is known (decides downloads, see isPublicDomain) */
  diedBefore?: number | null;
  bornPlace: string | null;
  diedPlace: string | null;
  writingLangs: string[];
  /** Rendered HTML */
  bioAz: string | null;
  bioRu: string | null;
  bioEn: string | null;
  bioSources: unknown;
  portraitSource: string | null;
  portraitCredit: string | null;
  wikidataId: string | null;
  /** Books that hold at least one published work */
  collections: (Omit<BookSummary, 'author' | 'createdAt'>)[];
  /** The first works that belong to no book (at most 30); `standaloneCount` is how many there are */
  works: WorkRef[];
  standaloneCount: number;
  /** All published works, in books or not */
  worksCount: number;
  /** The first few; the rest load from /authors/:slug/artworks when the reader asks */
  artworks: unknown[];
  artworksCount: number;
}

/** Published counts behind the homepage catalog */
export interface Catalog {
  works: number;
  forms: Partial<Record<string, number>>;
  genres: Partial<Record<string, number>>;
  authors: Partial<Record<string, number>>;
}

export type TagKind = 'THEME' | 'MOOD' | 'AUDIENCE' | 'ERA';

export interface TagRef {
  slug: string;
  kind: TagKind;
  nameAz: string;
  nameRu: string | null;
  nameEn: string | null;
}

export interface TagSummary extends TagRef {
  works: number;
}

export interface TagDetail extends TagSummary {
  authors: { slug: string; nameAz: string; nameRu: string | null; nameEn: string | null; works: number }[];
}

export interface MoreWork {
  slug: string;
  titleAz: string;
  titleRu: string | null;
  titleEn: string | null;
  genre: string;
  form: string | null;
  year: number | null;
  wordCount?: number;
  incipit: { lines: string[]; lang: string };
  /** On the more-by-author shelf: this part stands for its whole book, or for the numbered edition that book is a volume of */
  book?: { slug: string; titleAz: string; titleRu: string | null; titleEn: string | null; set: { key: string; base: string } | null };
}

export interface OtherWork extends MoreWork {
  author: { slug: string; nameAz: string; nameRu: string | null; nameEn: string | null };
}

interface NavItem {
  slug: string;
  titleAz: string;
  titleRu: string | null;
  titleEn?: string | null;
}

export interface PoemOfTheDay {
  slug: string;
  titleAz: string;
  titleRu: string | null;
  titleEn: string | null;
  form: string | null;
  year: number | null;
  date: string;
  /** The UI language it was picked for; its title and opening lines are in it */
  lang: 'az' | 'ru' | 'en';
  excerpt: string[];
  author: { slug: string; nameAz: string; nameRu: string | null; nameEn: string | null };
}

interface SitemapEntry {
  slug: string;
  updatedAt: string;
}

interface SitemapEntries {
  /** `works`: the author has published works (absent from an older API: assume so) */
  authors: (SitemapEntry & { works?: boolean })[];
  /** `locales`: where the book has a title in that language (absent from an older API: all) */
  collections: (SitemapEntry & { locales?: string[] })[];
  /** `locales`: where the page has text in that language (absent from an older API: all) */
  works: (SitemapEntry & { locales?: string[] })[];
  blog: SitemapEntry[];
}

export interface PublicSubmission {
  type: 'WORK' | 'TRANSLATION' | 'AUTHOR';
  payload: Record<string, unknown>;
  contactName: string;
  contactEmail: string;
  sourceNote?: string;
  /** Honeypot */
  website?: string;
}
