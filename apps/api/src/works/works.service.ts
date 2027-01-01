import { HEAD_CHARS, excerpt, incipitLines } from './incipit';
import { publishedArtworks } from '../common/utils/artwork';
import { Injectable, NotFoundException, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Language, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SearchService } from '../search/search.service';
import { ScansService } from '../downloads/scans.service';
import { CreateWorkDto, UpdateWorkDto } from './dto/create-work.dto';
import { QueryWorksDto } from './dto/query-works.dto';
import { safeWorkBase, slugify, uniqueSlug } from '../common/utils/slug';
import { renderMarkdown } from '../common/utils/markdown';
import { inReadingBand, readingBandOf } from './reading-time';
import { wholeBooks, type WholeBook } from './whole-books';
import { withPlayParts } from '../collections/parts';
import { SimilarIndex, pickSimilar } from './similar';
import { paginationArgs, paginatedResult } from '../common/utils/pagination';
import { RTL_LANGUAGES, groupVolumes } from '@irs-az/shared';
import type { WorkPayload } from '../submissions/dto/public-submission.dto';

/**
 * Poems offered by the randomizer and the poem of the day: ones an AZ/RU/EN reader can
 * actually read, i.e. written in Latin-script Azerbaijani or with an Azerbaijani translation.
 */
/** What readers may see: a published work of a published author */
export const VISIBLE_WORK = { status: 'PUBLISHED', author: { status: 'PUBLISHED' } } as const satisfies Prisma.WorkWhereInput;

const READABLE_POEM: Prisma.WorkWhereInput = {
  ...VISIBLE_WORK,
  genre: 'POEM',
  OR: [
    { originalLang: 'AZ_LATIN' },
    { translations: { some: { language: 'AZ_LATIN', status: 'PUBLISHED' } } },
  ],
};

export type UiLang = 'az' | 'ru' | 'en';

/**
 * Works a reader of this UI language can read entirely in it: Azerbaijani as before; Russian
 * and English need both a title and a published text (original or translation) in it.
 */
export function readableIn(lang: UiLang): Prisma.WorkWhereInput {
  if (lang === 'az') return { OR: READABLE_POEM.OR };
  const language: Language = lang === 'ru' ? 'RU' : 'EN';
  return {
    [lang === 'ru' ? 'titleRu' : 'titleEn']: { not: null },
    OR: [{ originalLang: language }, { translations: { some: { language, status: 'PUBLISHED' } } }],
  };
}

const readablePoem = (lang: UiLang): Prisma.WorkWhereInput => ({ ...VISIBLE_WORK, genre: 'POEM', ...readableIn(lang) });

/** Calendar day in Baku, the portal's home time zone (YYYY-MM-DD) */
function bakuDate(now = new Date()) {
  return now.toLocaleDateString('en-CA', { timeZone: 'Asia/Baku' });
}

/** FNV-1a, so every API instance picks the same poem for the same day */
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const UI_LANGUAGE: Record<string, Language> = { az: 'AZ_LATIN', ru: 'RU', en: 'EN' };

/** Orders computed in memory (sort=title, sort=popular) are kept this long per filter */
const ORDER_TTL_MS = 5 * 60_000;
const ORDER_CACHE_MAX = 40;

/** The randomizer's pool of slugs is re-read this often */
const RANDOM_TTL_MS = 5 * 60_000;
/** Views are counted in memory and written together this often */
const VIEW_FLUSH_MS = 5 * 60_000;

@Injectable()
export class WorksService implements OnApplicationBootstrap, OnApplicationShutdown {
  constructor(
    private prisma: PrismaService,
    private search: SearchService,
    private scans: ScansService,
  ) {
    this.viewTimer = setInterval(() => void this.flushViews(), VIEW_FLUSH_MS);
    this.viewTimer.unref();
  }

  private randomPool = new Map<UiLang, { slugs: string[]; expires: number }>();
  /** Works by other authors that read alike, from the literature galaxy (nearest.json) */
  private similar = SimilarIndex.load();
  private views = new Map<string, number>();
  private viewTimer: NodeJS.Timeout;

  /** The works list's default order takes two seconds to work out: ready before the first reader asks */
  onApplicationBootstrap() {
    void this.findAll({ sort: 'popular', books: 'whole', incipit: 'az', limit: 30 } as QueryWorksDto).catch(() => undefined);
  }

  async onApplicationShutdown() {
    clearInterval(this.viewTimer);
    await this.flushViews();
  }

  /**
   * viewCount feeds sort=popular. One UPDATE per page view was a write on the hottest read
   * path (and bumped updatedAt, so every read looked like an edit to the sitemap); views
   * are tallied here and written in one statement that leaves updatedAt alone.
   */
  async flushViews() {
    if (!this.views.size) return;
    const batch = [...this.views.entries()];
    this.views.clear();
    try {
      await this.prisma.$executeRaw`
        UPDATE "Work" AS w SET "viewCount" = w."viewCount" + v.n
        FROM (VALUES ${Prisma.join(batch.map(([id, n]) => Prisma.sql`(${id}, ${n}::int)`))}) AS v(id, n)
        WHERE w.id = v.id`;
    } catch (err) {
      // Counted again with the next batch (the works may be locked by a content sync)
      for (const [id, n] of batch) this.views.set(id, (this.views.get(id) ?? 0) + n);
      console.warn(`View counts not saved yet: ${(err as Error).message}`);
    }
  }

  private orders = new Map<string, { ids: string[]; expires: number }>();
  private ordersLoading = new Map<string, Promise<string[]>>();

  /**
   * An order by its key, kept for ORDER_TTL_MS. Once its time is up the old one is given while a
   * new one is worked out, once for everyone asking; only an order never asked for is waited for.
   */
  private async keptOrder(key: string, load: () => Promise<string[]>): Promise<string[]> {
    const hit = this.orders.get(key);
    if (hit && hit.expires > Date.now()) return hit.ids;
    let loading = this.ordersLoading.get(key);
    if (!loading) {
      loading = load()
        .then((ids) => {
          this.orders.delete(key); // set again at the end: the least recently refreshed goes first
          if (this.orders.size >= ORDER_CACHE_MAX) this.orders.delete(this.orders.keys().next().value!);
          this.orders.set(key, { ids, expires: Date.now() + ORDER_TTL_MS });
          return ids;
        })
        .finally(() => this.ordersLoading.delete(key));
      this.ordersLoading.set(key, loading);
    }
    if (!hit) return loading;
    loading.catch(() => undefined); // the old order stays; the next request tries again
    return hit.ids;
  }

  /**
   * Every matching work's id in an order the database cannot produce itself:
   * - title: by the Azerbaijani alphabet (or the Russian/English one for titles in `titleLang`),
   *   leading quotes and dashes ignored, "Qəzəl 9" before "Qəzəl 10";
   * - popular: authors ranked by how much they are read (then by how much they wrote) take
   *   turns, each giving its most-read work not yet listed, in book order where reads tie —
   *   so the first page is thirty authors' best-read works, not thirty works of one author.
   */
  private orderedIds(where: Prisma.WorkWhereInput, sort: 'title' | 'popular', titleLang: UiLang = 'az', grouped = false) {
    const key = `${sort}|${titleLang}|${grouped}|${JSON.stringify(where)}`;
    return this.keptOrder(key, () => this.loadOrder(where, sort, titleLang, grouped));
  }

  private async loadOrder(where: Prisma.WorkWhereInput, sort: 'title' | 'popular', titleLang: UiLang, grouped: boolean) {
    let ids: string[];
    if (sort === 'title') {
      const field = ({ az: 'titleAz', ru: 'titleRu', en: 'titleEn' } as const)[titleLang];
      const titles = { titleAz: true, titleRu: true, titleEn: true } as const;
      const rows = await this.prisma.work.findMany({
        where,
        select: { id: true, ...titles, collection: { select: { isWhole: true, ...titles } } },
      });
      const collator = new Intl.Collator(titleLang, { sensitivity: 'base', ignorePunctuation: true, numeric: true });
      ids = rows
        // A book's first part stands for the book (books=whole): sorted by the book's title
        .map((r) => (grouped && r.collection?.isWhole ? { ...r.collection, id: r.id } : r))
        .map((r) => ({ id: r.id, title: r[field] || r.titleAz }))
        .sort((a, b) => collator.compare(a.title, b.title) || (a.id < b.id ? -1 : 1))
        .map((r) => r.id);
    } else {
      const [rows, collections] = await Promise.all([
        this.prisma.work.findMany({
          where,
          select: { id: true, authorId: true, viewCount: true, collectionId: true, order: true },
        }),
        this.prisma.collection.findMany({ select: { id: true, order: true } }),
      ]);
      const bookOrder = new Map(collections.map((c) => [c.id, c.order ?? 0]));
      const byAuthor = new Map<string, typeof rows>();
      for (const r of rows) {
        const list = byAuthor.get(r.authorId);
        if (list) list.push(r);
        else byAuthor.set(r.authorId, [r]);
      }
      const place = (r: (typeof rows)[number]) => (r.collectionId ? bookOrder.get(r.collectionId) ?? 0 : Number.MAX_SAFE_INTEGER);
      const authors = [...byAuthor.entries()]
        .map(([authorId, works]) => ({
          authorId,
          views: works.reduce((sum, w) => sum + w.viewCount, 0),
          works: works.sort(
            (a, b) =>
              b.viewCount - a.viewCount || place(a) - place(b) || (a.order ?? 0) - (b.order ?? 0) || (a.id < b.id ? -1 : 1),
          ),
        }))
        .sort((a, b) => b.views - a.views || b.works.length - a.works.length || (a.authorId < b.authorId ? -1 : 1));
      ids = [];
      for (let round = 0; ids.length < rows.length; round++) {
        for (const a of authors) if (a.works[round]) ids.push(a.works[round].id);
      }
    }
    return ids;
  }

  /** Ids of the works any of the filters lets in, by year (none last), then id; cached like the orders */
  private idsByYear(wheres: Prisma.WorkWhereInput[]) {
    return this.keptOrder(`year|${JSON.stringify(wheres)}`, async () => {
      const found = await Promise.all(wheres.map((where) => this.prisma.work.findMany({ where, select: { id: true, year: true } })));
      const years = new Map(found.flat().map((w) => [w.id, w.year ?? Infinity]));
      return [...years.keys()].sort((a, b) => {
        const [x, y] = [years.get(a)!, years.get(b)!];
        return x === y ? (a < b ? -1 : 1) : x - y;
      });
    });
  }

  /**
   * First two lines of each work, in the reader's language, else in Azerbaijani (a Persian rubai
   * read on /ru with only an Azerbaijani translation opens with the Azerbaijani line), else in the
   * original. Only the head of each text is read; the whole of one only where the head can't tell.
   */
  private async incipits(ids: string[], language: Language) {
    const out = new Map<string, { lines: string[]; lang: Language }>();
    const languages = [...new Set([language, 'AZ_LATIN' as Language])];
    const read = (from: string[], chars: number) =>
      this.prisma.$queryRaw<{ id: string; lang: Language; head: string; cut: boolean }[]>`
        SELECT w.id, t.lang, left(t.body, ${chars}::int) AS head, length(left(t.body, ${chars + 1}::int)) > ${chars} AS cut
        FROM "Work" w
        CROSS JOIN LATERAL (
          SELECT x.body, x.lang FROM (
            -- an original with no text (a translation-only work) comes last
            SELECT w.body, w."originalLang" AS lang, 0 AS own, true AS "isDefault", w."createdAt",
                   left(w.body, 2000) ~ '\\S' AS filled
            UNION ALL
            SELECT t.body, t.language, 1, t."isDefault", t."createdAt", true FROM "Translation" t
            WHERE t."workId" = w.id AND t.status = 'PUBLISHED' AND t.language::text IN (${Prisma.join(languages)})
          ) x
          ORDER BY x.filled DESC, array_position(ARRAY[${Prisma.join(languages)}]::text[], x.lang::text) NULLS LAST,
                   x.own, x."isDefault" DESC, x."createdAt"
          LIMIT 1
        ) t
        WHERE w.id IN (${Prisma.join(from)})`;
    if (!ids.length) return out;
    const unsure: string[] = [];
    for (const row of await read(ids, HEAD_CHARS)) {
      const lines = incipitLines(row.head, row.cut);
      if (lines) out.set(row.id, { lines, lang: row.lang });
      else unsure.push(row.id);
    }
    if (unsure.length) {
      for (const row of await read(unsure, 10_000_000)) out.set(row.id, { lines: incipitLines(row.head, false)!, lang: row.lang });
    }
    return out;
  }

  private wholeIndex: { books: WholeBook[]; expires: number } | null = null;
  private wholeLoading: Promise<WholeBook[]> | null = null;

  /**
   * Every visible book that is one work in parts, with its first part and totals. It takes the
   * server a couple of seconds to read, so once its time is up the old list is given while a new
   * one is read, once for everyone asking
   */
  private async wholeBookIndex() {
    if (this.wholeIndex && this.wholeIndex.expires > Date.now()) return this.wholeIndex.books;
    this.wholeLoading ??= this.loadWholeBooks().finally(() => {
      this.wholeLoading = null;
    });
    if (!this.wholeIndex) return this.wholeLoading;
    this.wholeLoading.catch(() => undefined); // the old list stays; the next request tries again
    return this.wholeIndex.books;
  }

  private async loadWholeBooks() {
    const parts = await this.prisma.work.findMany({
      where: { ...VISIBLE_WORK, collection: { isWhole: true } },
      select: { id: true, collectionId: true, order: true, wordCount: true, genre: true },
    });
    const books = wholeBooks(parts.map((p) => ({ ...p, collectionId: p.collectionId! })));
    this.wholeIndex = { books, expires: Date.now() + ORDER_TTL_MS };
    return books;
  }

  private daily = new Map<UiLang, Awaited<ReturnType<WorksService['loadDaily']>>>();

  async findAll(query: QueryWorksDto) {
    const { skip, take, page, limit } = paginationArgs(query);

    // books=whole: a book in parts is its first part, kept when the whole book's reading time is in the band
    const grouped = query.books === 'whole';
    const books = grouped ? await this.wholeBookIndex() : [];
    // and under a tag when any of its parts carries it (tags are put on parts, not books)
    // The tag goes into the query by id: by slug, Postgres can't tell a tag of 25 works from one of
    // 5,000 and walks every work in the library looking for it
    const tag = query.tag ? await this.prisma.tag.findUnique({ where: { slug: query.tag }, select: { id: true } }) : null;
    const tagged = query.tag && { tags: { some: { tagId: tag?.id ?? '', source: { not: 'REJECTED' as const } } } };
    const taggedBooks =
      grouped && tagged
        ? new Set(
            (
              await this.prisma.work.findMany({
                where: { ...VISIBLE_WORK, ...tagged, collection: { isWhole: true } },
                select: { collectionId: true },
                distinct: ['collectionId'],
              })
            ).map((w) => w.collectionId),
          )
        : null;
    const firstIds = books
      .filter((b) => !query.time || readingBandOf(b.wordCount, b.genre) === query.time)
      .filter((b) => !taggedBooks || taggedBooks.has(b.collectionId))
      .map((b) => b.firstId);
    const partFilters: Prisma.WorkWhereInput[] = [...(query.time ? [inReadingBand(query.time)] : []), ...(tagged ? [tagged] : [])];
    const partsClause: Prisma.WorkWhereInput[] = grouped
      ? [
          {
            OR: [
              { AND: [{ OR: [{ collectionId: null }, { collection: { isWhole: false } }] }, ...partFilters] },
              { id: { in: firstIds } },
            ],
          },
        ]
      : partFilters;

    const whereParts = (clause: Prisma.WorkWhereInput[]): Prisma.WorkWhereInput => ({
      ...(query.all !== 'true' && VISIBLE_WORK),
      ...(query.genre && { genre: query.genre }),
      ...(query.form && { form: query.form }),
      ...(query.lang && { originalLang: query.lang }),
      ...(query.yearFrom && { year: { gte: query.yearFrom } }),
      ...(query.yearTo && { year: { ...((query.yearFrom && { gte: query.yearFrom }) || {}), lte: query.yearTo } }),
      ...(query.authorSlug && {
        author: { slug: query.authorSlug, ...(query.all !== 'true' && { status: 'PUBLISHED' as const }) },
      }),
      // Each brings its own OR, so they go side by side under AND
      ...((query.readableIn || clause.length > 0) && {
        AND: [...(query.readableIn ? [readableIn(query.readableIn)] : []), ...clause],
      }),
      ...(query.q && {
        OR: (['titleAz', 'titleRu', 'titleEn'] as const).map((field) => ({
          [field]: { contains: query.q, mode: 'insensitive' as const },
        })),
      }),
    });
    const where = whereParts(partsClause);

    const incipitLanguage = query.incipit ? UI_LANGUAGE[query.incipit] : undefined;
    const select = {
      id: true,
      slug: true,
      titleAz: true,
      titleRu: true,
      titleEn: true,
      genre: true,
      form: true,
      year: true,
      yearApprox: true,
      originalLang: true,
      status: true,
      wordCount: true,
      author: {
        select: { slug: true, nameAz: true, nameRu: true, nameEn: true },
      },
      collection: {
        select: { id: true, slug: true, titleAz: true, titleRu: true, titleEn: true, genre: true, isWhole: true },
      },
    } satisfies Prisma.WorkSelect;
    const bookOf = new Map(books.map((b) => [b.collectionId, b]));
    /** The book a first part stands for (books=whole): its titles, parts and whole reading length */
    const withBooks = async (data: object[]): Promise<object[]> => {
      if (!grouped) return data;
      type Row = { collection: { id: string; slug: string; titleAz: string; titleRu: string | null; titleEn: string | null; genre: string; isWhole: boolean } | null };
      const whole = (data as Row[]).filter((w) => w.collection?.isWhole && bookOf.has(w.collection.id)).map((w) => w.collection!);
      const counted = new Map((await withPlayParts(this.prisma, whole)).map((c) => [c.id, c]));
      return (data as Row[]).map((w) => {
        const c = w.collection && counted.get(w.collection.id);
        if (!c) return w;
        const b = bookOf.get(c.id)!;
        return { ...w, book: { ...c, workCount: b.parts, wordCount: b.wordCount } };
      });
    };
    const withIncipits = async (data: { id: string }[]): Promise<object[]> => {
      if (!incipitLanguage) return withBooks(data);
      const [rows, opening] = await Promise.all([withBooks(data), this.incipits(data.map((w) => w.id), incipitLanguage)]);
      return rows.map((w) => ({ ...w, incipit: opening.get((w as { id: string }).id) }));
    };

    // Works under a tag and books with a tagged part, by year: asked for apart and merged here. As
    // one query, "these works or those books", Postgres walks the whole library in order of year
    const byYearUnderTag = grouped && tagged && query.sort !== 'recent';
    if (query.sort === 'title' || query.sort === 'popular' || byYearUnderTag) {
      const ids =
        query.sort === 'title' || query.sort === 'popular'
          ? await this.orderedIds(where, query.sort, query.titleLang, grouped)
          : await this.idsByYear([
              whereParts([{ OR: [{ collectionId: null }, { collection: { isWhole: false } }] }, ...partFilters]),
              whereParts([{ id: { in: firstIds } }]),
            ]);
      const pageIds = ids.slice(skip, skip + take);
      // Visibility asked again: a kept order may still name a work unpublished since
      const found = await this.prisma.work.findMany({
        where: { id: { in: pageIds }, ...(query.all !== 'true' && VISIBLE_WORK) },
        select,
      });
      const byId = new Map(found.map((w) => [w.id, w]));
      const data = pageIds.map((id) => byId.get(id)).filter((w): w is (typeof found)[number] => !!w);
      return paginatedResult(await withIncipits(data), ids.length, page, limit);
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.work.findMany({
        where,
        skip,
        take,
        // id last: years repeat (and are often missing), and pages must not share works
        orderBy:
          query.sort === 'recent'
            ? [{ createdAt: 'desc' }, { id: 'asc' }]
            : [{ year: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
        select,
      }),
      this.prisma.work.count({ where }),
    ]);

    return paginatedResult(await withIncipits(data), total, page, limit);
  }

  async findById(id: string) {
    const work = await this.prisma.work.findUnique({
      where: { id },
      include: {
        author: { select: { slug: true, nameAz: true } },
        collection: { select: { slug: true, titleAz: true } },
        tags: { select: { source: true, tag: { select: { slug: true } } } },
      },
    });
    if (!work) throw new NotFoundException('Work not found');
    return work;
  }

  /**
   * Editor changes to a work's tags. Adding marks the tag EDITOR (kept by the rules);
   * removing marks it REJECTED, so re-running the keyword rules won't bring it back.
   */
  async setTags(id: string, { add = [], remove = [] }: { add?: string[]; remove?: string[] }) {
    const work = await this.prisma.work.findUnique({ where: { id }, select: { id: true } });
    if (!work) throw new NotFoundException('Work not found');

    const slugs = [...new Set([...add, ...remove])];
    const tags = await this.prisma.tag.findMany({ where: { slug: { in: slugs } }, select: { id: true, slug: true } });
    const idOf = new Map(tags.map((t) => [t.slug, t.id]));
    const unknown = slugs.filter((s) => !idOf.has(s));
    if (unknown.length) throw new NotFoundException(`Unknown tags: ${unknown.join(', ')}`);

    const upsert = (slug: string, source: 'EDITOR' | 'REJECTED') =>
      this.prisma.workTag.upsert({
        where: { workId_tagId: { workId: id, tagId: idOf.get(slug)! } },
        create: { workId: id, tagId: idOf.get(slug)!, source },
        update: { source },
      });
    await this.prisma.$transaction([
      ...add.map((slug) => upsert(slug, 'EDITOR')),
      ...remove.filter((slug) => !add.includes(slug)).map((slug) => upsert(slug, 'REJECTED')),
    ]);

    return this.prisma.workTag.findMany({
      where: { workId: id },
      select: { source: true, tag: { select: { slug: true } } },
    });
  }

  /** Current slug for a work's current or previous slug, so old URLs can redirect. */
  /** Published works and books among these slugs: id, titles and author, nothing heavy */
  async brief(workSlugs: string[], bookSlugs: string[]) {
    const author = { select: { slug: true, nameAz: true, nameRu: true, nameEn: true } };
    const titles = { titleAz: true, titleRu: true, titleEn: true } as const;
    const [works, books] = await Promise.all([
      workSlugs.length
        ? this.prisma.work.findMany({
            where: { ...VISIBLE_WORK, slug: { in: workSlugs } },
            select: { id: true, slug: true, ...titles, author },
          })
        : [],
      bookSlugs.length
        ? this.prisma.collection.findMany({
            where: { status: 'PUBLISHED', author: { status: 'PUBLISHED' }, slug: { in: bookSlugs } },
            select: { id: true, slug: true, ...titles, author },
          })
        : [],
    ]);
    return { works, books };
  }

  async resolveSlug(slug: string) {
    const work = await this.prisma.work.findFirst({
      where: { ...VISIBLE_WORK, OR: [{ slug }, { previousSlugs: { has: slug } }] },
      select: { slug: true },
    });
    if (!work) throw new NotFoundException('Work not found');
    return work;
  }

  async findBySlug(slug: string) {
    const work = await this.prisma.work.findUnique({
      where: { slug, ...VISIBLE_WORK },
      include: {
        author: {
          select: {
            slug: true,
            nameAz: true,
            nameRu: true,
            nameEn: true,
            portraitUrl: true,
            wikidataId: true,
            // Decide whether downloads are offered (isPublicDomain)
            bornYear: true,
            diedYear: true,
            diedBefore: true,
            period: true,
          },
        },
        collection: {
          // id: the reader's marks on the book follow the reading of this work
          // isWhole: a part's page title names its book
          select: { id: true, slug: true, titleAz: true, titleRu: true, titleEn: true, isWhole: true },
        },
        translations: {
          where: { status: 'PUBLISHED' },
          orderBy: [{ isDefault: 'desc' }, { language: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            language: true,
            type: true,
            body: true,
            bodyHtml: true,
            translator: true,
            translatorNote: true,
            year: true,
            sourceNote: true,
            isDefault: true,
            scriptDirection: true,
          },
        },
        tags: {
          where: { source: { not: 'REJECTED' } },
          orderBy: [{ tag: { kind: 'asc' } }, { tag: { order: 'asc' } }],
          select: { tag: { select: { slug: true, kind: true, nameAz: true, nameRu: true, nameEn: true } } },
        },
        // Miniatures painted for this passage (Artwork.workId, from Azad Bilik's scene catalogues)
        artworks: publishedArtworks,
      },
    });

    if (!work) throw new NotFoundException('Work not found');

    this.views.set(work.id, (this.views.get(work.id) ?? 0) + 1);

    // The same text under other authors' names, where they are published
    const sameText = work.sameTextAs.length
      ? await this.prisma.work.findMany({
          where: { slug: { in: work.sameTextAs }, ...VISIBLE_WORK },
          select: {
            slug: true,
            titleAz: true,
            titleRu: true,
            titleEn: true,
            author: { select: { slug: true, nameAz: true, nameRu: true, nameEn: true } },
          },
        })
      : [];

    // The scanned book the text was transcribed from, opened at the work's page
    return { ...work, sameText, scan: await this.scans.forWork(work) };
  }

  /** The prev/next navigation — most performance-critical query */
  async getNav(slug: string) {
    const work = await this.prisma.work.findFirst({
      where: { slug, ...VISIBLE_WORK },
      select: { id: true, collectionId: true, order: true },
    });

    if (!work?.collectionId || work.order == null) {
      return { prev: null, next: null };
    }

    const [prev, next] = await this.prisma.$transaction([
      this.prisma.work.findFirst({
        where: {
          collectionId: work.collectionId,
          order: { lt: work.order },
          status: 'PUBLISHED',
        },
        orderBy: { order: 'desc' },
        select: { slug: true, titleAz: true, titleRu: true, titleEn: true },
      }),
      this.prisma.work.findFirst({
        where: {
          collectionId: work.collectionId,
          order: { gt: work.order },
          status: 'PUBLISHED',
        },
        orderBy: { order: 'asc' },
        select: { slug: true, titleAz: true, titleRu: true, titleEn: true },
      }),
    ]);

    return { prev, next };
  }

  /** Slug of a random readable poem */
  async random(lang: UiLang = 'az') {
    let pool = this.randomPool.get(lang);
    if (!pool || pool.expires < Date.now()) {
      const rows = await this.prisma.work.findMany({ where: readablePoem(lang), select: { slug: true } });
      pool = { slugs: rows.map((r) => r.slug), expires: Date.now() + RANDOM_TTL_MS };
      this.randomPool.set(lang, pool);
    }
    if (!pool.slugs.length) throw new NotFoundException('No poems yet');
    return { slug: pool.slugs[Math.floor(Math.random() * pool.slugs.length)] };
  }

  /**
   * A handful of other works by the same author, with their opening lines.
   * The pick is stable per work (so the page caches well) but differs between works.
   * A book that is one work in parts (Collection.isWhole) is one pick, shown by its first part
   * and named as the book; such books that are volumes of a numbered edition are one pick, the
   * set, as the shelves show them. This work's own book or set is left out.
   */
  async moreByAuthor(slug: string, locale = 'az', take = 4) {
    const work = await this.prisma.work.findFirst({
      where: { slug, ...VISIBLE_WORK },
      select: { id: true, authorId: true, collectionId: true },
    });
    if (!work) throw new NotFoundException('Work not found');

    const [books, works] = await Promise.all([
      this.prisma.collection.findMany({
        where: { authorId: work.authorId, status: 'PUBLISHED' },
        orderBy: { order: 'asc' },
        select: { id: true, slug: true, titleAz: true, titleRu: true, titleEn: true, isWhole: true, order: true },
      }),
      this.prisma.work.findMany({
        where: { authorId: work.authorId, status: 'PUBLISHED' },
        orderBy: { id: 'asc' },
        select: { id: true, collectionId: true, order: true },
      }),
    ]);
    const bookOf = new Map(books.map((b) => [b.id, b]));
    const setOf = new Map<string, { key: string; base: string }>();
    for (const entry of groupVolumes(books)) {
      if ('set' in entry) for (const v of entry.set.volumes) setOf.set(v.book.id, { key: entry.set.key, base: entry.set.base });
    }
    const entryOf = (w: { id: string; collectionId: string | null }) => {
      const book = w.collectionId ? bookOf.get(w.collectionId) : undefined;
      if (!book?.isWhole) return w.id;
      const set = setOf.get(book.id);
      return set ? `set:${set.key}` : `book:${book.id}`;
    };
    // Where a part stands in its book, and its book in the author's shelf: the first part stands for the book
    const place = (w: { collectionId: string | null; order: number | null }) => {
      const book = w.collectionId ? bookOf.get(w.collectionId) : undefined;
      return [book?.order ?? 0, w.order ?? 0] as const;
    };

    const own = entryOf(work);
    const firsts = new Map<string, (typeof works)[number]>();
    for (const w of works) {
      const entry = entryOf(w);
      if (entry === own) continue;
      const seen = firsts.get(entry);
      const [a, b] = place(w);
      const [c, d] = seen ? place(seen) : [Infinity, Infinity];
      if (!seen || a < c || (a === c && b < d)) firsts.set(entry, w);
    }
    const entries = [...firsts.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const start = entries.length > take ? hash(slug) % (entries.length - take + 1) : 0;
    const picked = entries.slice(start, start + take);

    const rows = await this.prisma.work.findMany({
      where: { id: { in: picked.map((w) => w.id) } },
      select: {
        id: true,
        slug: true,
        titleAz: true,
        titleRu: true,
        titleEn: true,
        genre: true,
        form: true,
        year: true,
        originalLang: true,
        wordCount: true,
        collectionId: true,
      },
    });
    const opening = await this.incipits(rows.map((r) => r.id), UI_LANGUAGE[locale] ?? 'AZ_LATIN');
    const byId = new Map(rows.map((r) => [r.id, r]));
    return picked.flatMap((p) => {
      const row = byId.get(p.id);
      if (!row) return [];
      const { id, collectionId, ...rest } = row;
      const card = { ...rest, incipit: opening.get(id) };
      const book = collectionId ? bookOf.get(collectionId) : undefined;
      if (!book?.isWhole) return [card];
      const set = setOf.get(book.id);
      return [{ ...card, book: { slug: book.slug, titleAz: book.titleAz, titleRu: book.titleRu, titleEn: book.titleEn, set: set ?? null } }];
    });
  }

  /**
   * Works by other poets, one per poet: those whose text reads most like this one (the similar
   * index), or, for a work the index doesn't know or with too few visible neighbours, poems that
   * share a theme with it. Stable per work either way, so pages cache well.
   */
  async byOtherPoets(slug: string, locale = 'az', take = 4) {
    const work = await this.prisma.work.findFirst({
      where: { slug, ...VISIBLE_WORK },
      select: {
        id: true,
        authorId: true,
        tags: {
          where: { source: { not: 'REJECTED' }, tag: { kind: 'THEME' } },
          orderBy: { tag: { order: 'asc' } },
          select: { tag: { select: { id: true, slug: true, kind: true, nameAz: true, nameRu: true, nameEn: true } } },
        },
      },
    });
    if (!work) throw new NotFoundException('Work not found');

    const near = this.similar.of(work.id);
    if (near.length) {
      const visible = await this.prisma.work.findMany({
        where: { id: { in: near }, authorId: { not: work.authorId }, ...VISIBLE_WORK },
        select: { id: true, authorId: true },
      });
      const ids = pickSimilar(near, new Map(visible.map((w) => [w.id, w.authorId])), take);
      if (ids.length >= 2) return { theme: null, similar: true, works: await this.cards(ids, locale) };
    }

    /**
     * Up to `take` other poets in an order fixed by this work's slug, and one poem of each,
     * chosen the same way. Done in the database: poets first (an index probe each), then one
     * ordered pick per poet, instead of loading every other poet's poems to choose here.
     */
    const pickPerPoet = (tagId?: string) => {
      const tagged = tagId
        ? Prisma.sql`AND EXISTS (SELECT 1 FROM "WorkTag" wt WHERE wt."workId" = w.id AND wt."tagId" = ${tagId} AND wt.source <> 'REJECTED')`
        : Prisma.empty;
      return this.prisma.$queryRaw<{ authorId: string; id: string }[]>`
        WITH poets AS (
          SELECT a.id, md5(${slug} || a.id) AS place
          FROM "Author" a
          WHERE a.status = 'PUBLISHED' AND a.id <> ${work.authorId}
            AND EXISTS (
              SELECT 1 FROM "Work" w
              WHERE w."authorId" = a.id AND w.status = 'PUBLISHED' AND w.genre = 'POEM' ${tagged}
            )
          ORDER BY place, a.id
          LIMIT ${take}
        )
        SELECT p.id AS "authorId", pick.id
        FROM poets p
        CROSS JOIN LATERAL (
          SELECT w.id FROM "Work" w
          WHERE w."authorId" = p.id AND w.status = 'PUBLISHED' AND w.genre = 'POEM' ${tagged}
          ORDER BY md5(${slug} || w.id), w.id
          LIMIT 1
        ) pick
        ORDER BY p.place, p.id`;
    };

    // The work's first theme that other poets also wrote on
    let theme: (typeof work.tags)[number]['tag'] | null = null;
    let picks: { authorId: string; id: string }[] = [];
    for (const { tag } of work.tags) {
      picks = await pickPerPoet(tag.id);
      if (picks.length >= 2) {
        theme = tag;
        break;
      }
    }
    if (!theme) picks = await pickPerPoet();

    const ids = picks.slice(0, take).map((p) => p.id);
    const { id: _themeId, ...themeRef } = theme ?? { id: '' };
    return { theme: theme ? themeRef : null, similar: false, works: await this.cards(ids, locale) };
  }

  /** Work cards (title, author, opening lines) for these ids, in this order */
  private async cards(ids: string[], locale: string) {
    const works = await this.prisma.work.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        slug: true,
        titleAz: true,
        titleRu: true,
        titleEn: true,
        genre: true,
        form: true,
        year: true,
        originalLang: true,
        wordCount: true,
        author: { select: { slug: true, nameAz: true, nameRu: true, nameEn: true } },
      },
    });
    const opening = await this.incipits(ids, UI_LANGUAGE[locale] ?? 'AZ_LATIN');
    const order = new Map(ids.map((id, i) => [id, i]));
    return works
      .sort((a, b) => order.get(a.id)! - order.get(b.id)!)
      .map(({ id, ...w }) => ({ ...w, incipit: opening.get(id) }));
  }

  /**
   * The genres and forms that leave something of an author's works list (books=whole): what
   * readers can see, a book in parts under the genre and form of its first part, as findAll has it
   */
  async authorFilters(authorSlug: string): Promise<{ genres: string[]; forms: string[] }> {
    const books = await this.wholeBookIndex();
    const rows = await this.prisma.work.groupBy({
      by: ['genre', 'form'],
      where: {
        status: 'PUBLISHED',
        author: { slug: authorSlug, status: 'PUBLISHED' },
        OR: [{ collectionId: null }, { collection: { isWhole: false } }, { id: { in: books.map((b) => b.firstId) } }],
      },
    });
    return {
      genres: [...new Set(rows.map((r) => r.genre))],
      forms: [...new Set(rows.flatMap((r) => r.form ?? []))],
    };
  }

  /**
   * Published counts for the homepage catalog: works by form and genre, authors by type. Each
   * count is the total of the works list its tile opens (books=whole): what readers can see
   * (VISIBLE_WORK), and a book that is one work in parts (Collection.isWhole) once, under the form
   * and genre of its first part (the rule of wholeBooks in whole-books.ts)
   */
  async catalog() {
    const pub = { status: 'PUBLISHED' as const };
    const [counts, authors] = await Promise.all([
      // One row per form, one per genre and the total; GROUPING() says which kind a row is
      this.prisma.$queryRaw<{ form: string | null; genre: string | null; byForm: boolean; byGenre: boolean; n: number }[]>`
        WITH visible AS (
          SELECT w.id, w.form, w.genre, w."order", w."collectionId", c."isWhole" IS TRUE AS whole
          FROM "Work" w
          JOIN "Author" a ON a.id = w."authorId"
          LEFT JOIN "Collection" c ON c.id = w."collectionId"
          WHERE w.status = 'PUBLISHED' AND a.status = 'PUBLISHED'
        ),
        counted AS (
          SELECT form, genre FROM visible WHERE NOT whole
          UNION ALL
          SELECT form, genre FROM (
            SELECT DISTINCT ON ("collectionId") form, genre
            FROM visible
            WHERE whole
            ORDER BY "collectionId", "order" ASC NULLS LAST, id COLLATE "C" ASC
          ) first_parts
        )
        SELECT form::text AS form, genre::text AS genre,
               GROUPING(form) = 0 AS "byForm", GROUPING(genre) = 0 AS "byGenre", COUNT(*)::int AS n
        FROM counted
        GROUP BY GROUPING SETS ((form), (genre), ())`,
      // Only authors with published works: empty duplicate records don't count
      this.prisma.author.findMany({
        where: { ...pub, works: { some: pub } },
        select: { type: true, otherTypes: true },
      }),
    ]);
    const forms: Record<string, number> = {};
    const genres: Record<string, number> = {};
    let works = 0;
    for (const r of counts) {
      if (r.byForm) {
        if (r.form) forms[r.form] = r.n;
      } else if (r.byGenre) {
        if (r.genre) genres[r.genre] = r.n;
      } else works = r.n;
    }
    return {
      works,
      forms,
      genres,
      // An author of several kinds counts in each of their lists, as the lists show them (a playwright among the writers too)
      authors: authors
        .flatMap((a) => [...new Set([a.type, ...a.otherTypes].flatMap((t) => (t === 'PLAYWRIGHT' ? [t, 'WRITER' as const] : [t])))])
        .reduce<Record<string, number>>((acc, type) => ({ ...acc, [type]: (acc[type] ?? 0) + 1 }), {}),
    };
  }

  /**
   * Poem of the day: the same for everyone until midnight in Baku. Each UI language gets one
   * it can read in full (title and text in that language), with its opening lines from that text.
   */
  async poemOfTheDay(lang: UiLang = 'az') {
    return (await this.dailyPoem(lang)).work;
  }

  /** The poem of the day with a longer opening, for posting elsewhere (Telegram) */
  async dailyPoemOpening(lang: UiLang = 'az', lines = 8) {
    const { work, text } = await this.dailyPoem(lang);
    return { ...work, excerpt: excerpt(text, lines) };
  }

  private async dailyPoem(lang: UiLang) {
    const date = bakuDate();
    const cached = this.daily.get(lang);
    if (cached?.date === date) return cached;
    const daily = await this.loadDaily(lang, date);
    this.daily.set(lang, daily);
    return daily;
  }

  private async loadDaily(lang: UiLang, date: string) {
    const where = readablePoem(lang);
    const count = await this.prisma.work.count({ where });
    if (!count) throw new NotFoundException('No poems yet');
    const language = UI_LANGUAGE[lang];
    const work = await this.prisma.work.findFirstOrThrow({
      where,
      orderBy: { id: 'asc' },
      skip: hash(date) % count,
      select: {
        slug: true,
        titleAz: true,
        titleRu: true,
        titleEn: true,
        body: true,
        originalLang: true,
        form: true,
        year: true,
        author: { select: { slug: true, nameAz: true, nameRu: true, nameEn: true } },
        translations: {
          where: { language, status: 'PUBLISHED' },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
          take: 1,
          select: { body: true },
        },
      },
    });

    const { body, translations, ...rest } = work;
    const text = rest.originalLang === language ? body : translations[0]?.body ?? body;
    return { date, work: { ...rest, date, lang, excerpt: excerpt(text) }, text };
  }

  /** Readable, unused slug from the title; titles in other scripts fall back to the author's slug */
  private async newSlug(titles: (string | null | undefined)[], authorId: string) {
    const author = await this.prisma.author.findUniqueOrThrow({
      where: { id: authorId },
      select: { slug: true },
    });
    const base = safeWorkBase(titles.map((t) => slugify(t ?? '')).find(Boolean) ?? `${author.slug}-eser`, author.slug);
    return uniqueSlug(
      base,
      async (slug) =>
        (await this.prisma.work.count({
          where: { OR: [{ slug }, { previousSlugs: { has: slug } }] },
        })) > 0,
      author.slug,
    );
  }

  async create(dto: CreateWorkDto) {
    const slug = await this.newSlug([dto.titleAz, dto.titleRu, dto.titleEn], dto.authorId);
    const work = await this.prisma.work.create({
      data: { ...workFields(dto), slug, bodyHtml: renderMarkdown(dto.body) } as Prisma.WorkUncheckedCreateInput,
    });
    await this.search.reindexQuietly(work.id);
    return work;
  }

  async update(id: string, dto: UpdateWorkDto) {
    const data: Prisma.WorkUncheckedUpdateInput = workFields(dto);
    if (dto.body) data.bodyHtml = renderMarkdown(dto.body);
    const work = await this.prisma.work.update({ where: { id }, data });
    await this.search.reindexQuietly(id);
    return work;
  }

  async reorder(id: string, order: number) {
    return this.prisma.work.update({
      where: { id },
      data: { order },
    });
  }

  /** A work from an approved submission; `payload` has passed WorkPayload validation */
  async createFromPayload(
    payload: WorkPayload,
    { publish = true, sourceNote }: { publish?: boolean; sourceNote?: string | null } = {},
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const slug = await this.newSlug([payload.titleAz, payload.titleRu, payload.titleEn], payload.authorId);
    return db.work.create({
      data: {
        authorId: payload.authorId,
        titleAz: payload.titleAz,
        titleRu: payload.titleRu,
        titleEn: payload.titleEn,
        originalLang: payload.originalLang,
        scriptDirection: RTL_LANGUAGES.includes(payload.originalLang) ? 'RTL' : 'LTR',
        genre: payload.genre,
        form: payload.form,
        year: payload.year,
        body: payload.body,
        bodyHtml: renderMarkdown(payload.body),
        sourceNote,
        slug,
        status: publish ? 'PUBLISHED' : 'DRAFT',
      },
    });
  }
}

const WORK_FIELDS = [
  'titleAz', 'titleRu', 'titleFa', 'titleEn', 'body', 'originalLang', 'scriptDirection', 'genre', 'form',
  'year', 'yearApprox', 'order', 'authorId', 'collectionId', 'sourceNote', 'status',
] as const satisfies readonly (keyof CreateWorkDto)[];

/** Only the columns an editor may set, whatever else the object carries */
function workFields(dto: Partial<CreateWorkDto>) {
  return Object.fromEntries(WORK_FIELDS.filter((k) => dto[k] !== undefined).map((k) => [k, dto[k]]));
}
