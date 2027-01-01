import { groupVolumes, type VolumeSet } from '@irs-az/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Language, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCollectionDto, UpdateCollectionDto } from './dto/create-collection.dto';
import { QueryCollectionsDto } from './dto/query-collections.dto';
import { paginatedResult, paginationArgs } from '../common/utils/pagination';
import { slugify, uniqueSlug } from '../common/utils/slug';
import { withoutFootnoteMarks } from '../common/utils/footnotes';
import { publishedArtworks } from '../common/utils/artwork';
import { ScansService } from '../downloads/scans.service';
import { withPlayParts, playParts } from './parts';
import { oneOfEachAnthology, VARIED_READS, VARIED_WINDOW } from './variety';

/** A play's cast list is headed so; its first real paragraph comes after it */
const CAST_LIST = /^(iştirak ed|oyuncular|rollar|məclis əhli|əhvalatda iştirak|şəxslər|действующие лица)/i;
/** Prose openings run on by whole paragraphs until about this long, and are cut at a sentence end before the second */
const OPENING_ENOUGH = 650;
const OPENING_MAX = 1000;

/** A paragraph that reads as text, not a name, a heading or a list of characters */
function readsAsText(block: string) {
  const words = block.split(/\s+/).filter(Boolean).length;
  const sentences = block.split(/[.!?…]+\s+|\n+/).filter((s) => s.trim()).length || 1;
  return words >= 15 && words / sentences >= 4;
}

/**
 * A book's opening, from its first work's markdown: up to four lines of verse, or the first
 * paragraphs of prose, whole where they fit and cut at a sentence end near 1000 characters. A
 * play opens on its first paragraph that reads as text after the cast list, its lines kept. Headings, stage
 * directions in brackets, footnote numbers and markup are left out; null when nothing readable
 * remains.
 */
export function openingLines(body: string, verse: boolean, play = false): { text: string; verse: boolean } | null {
  const clean = (s: string) =>
    withoutFootnoteMarks(s)
      .replace(/^#+\s.*$/gm, '')
      .replace(/<[^>]+>/g, '')
      .replace(/[*_`>]/g, '')
      .replace(/\[(.*?)\]\(.*?\)/g, '$1')
      .trim();
  let raw = body.split(/\n{2,}/);
  if (play) {
    const cast = raw.findIndex((b) => CAST_LIST.test(b.replace(/^#+\s*/, '').replace(/[*_]/g, '').trim()));
    raw = raw.slice(cast + 1);
    const first = raw.findIndex((b) => readsAsText(clean(b)));
    if (first < 0) return null;
    raw = raw.slice(first);
  }
  const blocks = raw.map(clean).filter((b) => b && !/^\[.*\]$/s.test(b));
  if (!blocks.length) return null;
  if (verse) {
    const lines = blocks.join('\n').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 4);
    return lines.length ? { text: lines.join('\n'), verse: true } : null;
  }
  const paras: string[] = [];
  let length = 0;
  for (const block of blocks) {
    const para = play ? block.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n') : block.replace(/\s+/g, ' ');
    if (length + para.length <= OPENING_MAX) {
      paras.push(para);
      length += para.length;
      if (length >= OPENING_ENOUGH) break;
      continue;
    }
    const cut = para.slice(0, OPENING_MAX - length);
    const end = Math.max(...['. ', '! ', '? ', '.\n', '!\n', '?\n'].map((mark) => cut.lastIndexOf(mark)));
    if (end > 120) paras.push(cut.slice(0, end + 1));
    else if (!paras.length) paras.push(`${cut.slice(0, cut.lastIndexOf(' '))}…`);
    break;
  }
  return { text: paras.join('\n\n'), verse: false };
}

/** The start of an author's biography for a book's page: plain text of up to some 900 characters, whole sentences */
export function aboutAuthor(bio: string | null | undefined): string | null {
  const text = (bio ?? '')
    .replace(/^#+\s.*$/gm, '')
    .replace(/<[^>]+>/g, '')
    .replace(/!?\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/[*_`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= 900) return text || null;
  const cut = text.slice(0, 900);
  // Not after an initial or a short abbreviation ("M. F. Axundov", "təx. 1141")
  const last = [...cut.matchAll(/[\p{L}\p{N})»"]{4,}[.!?]\s(?=[\p{Lu}«])/gu)].pop();
  const end = last ? last.index + last[0].length : 0;
  return end > 200 ? cut.slice(0, end).trim() : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

const INCIPIT_MAX_WORKS = 1000;

/**
 * A few divans run to thousands of poems. Past this many parts a book's contents are given a
 * page at a time, when asked for by page
 */
const CONTENTS_PAGED_OVER = 600;
const CONTENTS_PER_PAGE = 300;

/** The page of a long book's contents, kept within what there is; null for a book shown whole */
export function contentsPage(total: number, page: number | undefined) {
  if (page === undefined || total <= CONTENTS_PAGED_OVER) return null;
  const pages = Math.ceil(total / CONTENTS_PER_PAGE);
  const at = Math.min(Math.max(page, 1), pages);
  const start = (at - 1) * CONTENTS_PER_PAGE;
  return { page: at, pages, start, end: Math.min(start + CONTENTS_PER_PAGE, total) };
}

/** What a page of contents can't tell about the whole book: its first part, its words by genre, its kinds of part */
export function contentsSummary(
  works: { id: string; slug: string; genre: string; form: string | null; year: number | null; wordCount: number }[],
) {
  const words: Record<string, number> = {};
  const kinds = new Map<string, { genre: string; form: string | null; year: number | null }>();
  for (const { genre, form, year, wordCount } of works) {
    words[genre] = (words[genre] ?? 0) + wordCount;
    kinds.set(`${genre}|${form}|${year}`, { genre, form, year });
  }
  return { total: works.length, first: { id: works[0].id, slug: works[0].slug }, words, kinds: [...kinds.values()] };
}

const UI_LANGUAGE = { az: 'AZ_LATIN', ru: 'RU', en: 'EN' } as const satisfies Record<string, Language>;

/** A work's first readable line from the start of its markdown; headings, bracketed stage directions and marks are skipped */
export function firstLine(head: string): string | null {
  for (const raw of head.split('\n')) {
    if (/^\s*#/.test(raw)) continue;
    const line = raw
      .replace(/\[(.*?)\]\(.*?\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .replace(/^[>*\s-]+/, '')
      .replace(/[*_`]/g, '')
      .trim();
    if (!line || /^\[.*\]$/.test(line) || !/[\p{L}\p{N}]/u.test(line)) continue;
    return line.length > 140 ? `${line.slice(0, line.lastIndexOf(' ', 140) > 60 ? line.lastIndexOf(' ', 140) : 140)}…` : line;
  }
  return null;
}

/** A book as the books list gives it */
const LISTED = {
  id: true,
  slug: true,
  titleAz: true,
  titleRu: true,
  titleEn: true,
  titleFa: true,
  genre: true,
  isWhole: true,
  year: true,
  yearApprox: true,
  originalLang: true,
  createdAt: true,
  author: { select: { slug: true, nameAz: true, nameRu: true, nameEn: true } },
  _count: { select: { works: { where: { status: 'PUBLISHED' } } } },
} satisfies Prisma.CollectionSelect;

/** A book as a numbered edition is read from */
type SetBook = { id: string; titleAz: string; authorId: string; genre: string };

/** A set as a list entry carries it: its genre only where every volume has the same */
const setSummary = (set: VolumeSet<SetBook>) => {
  const genres = new Set(set.volumes.map((v) => v.book.genre));
  return { key: set.key, base: set.base, unit: set.unit, count: set.count, genre: genres.size === 1 ? set.volumes[0].book.genre : null };
};

@Injectable()
export class CollectionsService {
  constructor(
    private prisma: PrismaService,
    private scans: ScansService,
  ) {}

  /** Published collections that hold at least one published work: the site's "books" */
  async findAll(query: QueryCollectionsDto) {
    const { skip, take, page, limit } = paginationArgs(query);

    const born: Prisma.IntNullableFilter = {
      ...(query.century && { gte: (query.century - 1) * 100 + 1, lte: query.century * 100 }),
      ...(query.bornBefore && { lt: query.bornBefore }),
    };
    const author: Prisma.AuthorWhereInput = {
      ...(query.authorSlug && { slug: query.authorSlug }),
      ...(Object.keys(born).length && { bornYear: born }),
    };
    const where: Prisma.CollectionWhereInput = {
      status: 'PUBLISHED',
      works: { some: { status: 'PUBLISHED' } },
      ...(query.genre && { genre: query.genre }),
      author: { ...author, status: 'PUBLISHED' },
      ...(query.titledIn === 'ru' && { titleRu: { not: null } }),
      ...(query.titledIn === 'en' && { titleEn: { not: null } }),
    };

    const orderBy: Prisma.CollectionOrderByWithRelationInput[] =
      query.sort === 'title' ? [{ titleAz: 'asc' }]
      : query.sort === 'year' ? [{ year: { sort: 'asc', nulls: 'last' } }, { titleAz: 'asc' }]
      : query.sort === 'size' ? [{ works: { _count: 'desc' } }, { titleAz: 'asc' }]
      : [{ createdAt: 'desc' }, { order: 'asc' }];

    if (query.sets && !query.onePerAuthor) return this.findAllInSets(where, orderBy, page, limit, skip, take);

    const read = (from: number, count: number) =>
      this.prisma.collection.findMany({
        where,
        orderBy,
        skip: from,
        take: count,
        ...(query.onePerAuthor && { distinct: ['authorId'] as Prisma.CollectionScalarFieldEnum[] }),
        select: LISTED,
      });
    const [first, total] = await Promise.all([
      read(skip, query.onePerAuthor ? take * VARIED_WINDOW : take),
      query.onePerAuthor
        ? this.prisma.collection.groupBy({ by: ['authorId'], where }).then((g) => g.length)
        : this.prisma.collection.count({ where }),
    ]);

    // A varied shelf reads on until it is full: one anthology can be a hundred books in a row
    let data = first;
    if (query.onePerAuthor) {
      const found = [...first];
      let last = first.length;
      data = oneOfEachAnthology(found, take);
      for (let more = 1; data.length < take && last === take * VARIED_WINDOW && more < VARIED_READS; more++) {
        const next = await read(skip + found.length, take * VARIED_WINDOW);
        last = next.length;
        found.push(...next);
        data = oneOfEachAnthology(found, take);
      }
    }

    // One book per author can't fold a set, but a volume still stands for its edition
    const setOf = query.sets ? await this.volumeSets([...new Set(data.map((c) => c.author.slug))]) : undefined;
    return paginatedResult(
      await withPlayParts(
        this.prisma,
        data.map(({ _count, ...c }) => {
          const set = setOf?.get(c.id);
          return { ...c, workCount: _count.works, ...(set && { set: setSummary(set) }) };
        }),
      ),
      total,
      page,
      limit,
    );
  }

  /** Every published artwork of a book, for the gallery's "show all" */
  async artworksOf(slug: string) {
    const collection = await this.prisma.collection.findUnique({
      where: { slug, status: 'PUBLISHED', author: { status: 'PUBLISHED' } },
      select: { artworks: publishedArtworks },
    });
    if (!collection) throw new NotFoundException('Collection not found');
    return collection.artworks;
  }

  /**
   * `lang`: the reader's UI language. With it every work carries its first line (`incipit`), from
   * the default translation into that language where there is one, else from the original; and
   * the book's opening comes with `openingTranslated` when its first work is translated.
   */
  /**
   * The books list with each author's numbered edition folded into one entry, where its first
   * volume falls in the order; the entry is that volume, with `set` naming the edition. The
   * folding needs every matching book, so the page is cut after it
   */
  private async findAllInSets(
    where: Prisma.CollectionWhereInput,
    orderBy: Prisma.CollectionOrderByWithRelationInput[],
    page: number,
    limit: number,
    skip: number,
    take: number,
  ) {
    // A set is read from all its author's books, so a filter that matches some of its volumes
    // still shows the whole edition, as the page it opens does
    const [all, setOf] = await Promise.all([
      this.prisma.collection.findMany({ where, orderBy, select: { id: true } }),
      this.volumeSets(),
    ]);
    const entries: { id: string; set?: VolumeSet<SetBook> }[] = [];
    const placed = new Set<VolumeSet<SetBook>>();
    for (const c of all) {
      const set = setOf.get(c.id);
      if (!set) entries.push({ id: c.id });
      else if (!placed.has(set)) {
        placed.add(set);
        // The set is shown by its first volume, wherever the order put the set
        entries.push({ id: set.volumes[0].book.id, set });
      }
    }

    const shown = entries.slice(skip, skip + take);
    const rows = await this.prisma.collection.findMany({ where: { id: { in: shown.map((e) => e.id) } }, select: LISTED });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const data = shown.flatMap(({ id, set }) => {
      const row = byId.get(id);
      if (!row) return [];
      const { _count, ...c } = row;
      return [{ ...c, workCount: _count.works, ...(set && { set: setSummary(set) }) }];
    });
    return paginatedResult(await withPlayParts(this.prisma, data), entries.length, page, limit);
  }

  /** Collection id → the numbered edition it is a volume of, read from the books of these authors (all, by default) */
  private async volumeSets(authorSlugs?: string[]) {
    const shelf = await this.prisma.collection.findMany({
      where: {
        status: 'PUBLISHED',
        works: { some: { status: 'PUBLISHED' } },
        author: { status: 'PUBLISHED', ...(authorSlugs && { slug: { in: authorSlugs } }) },
      },
      orderBy: { order: 'asc' },
      select: { id: true, titleAz: true, authorId: true, genre: true },
    });
    const byAuthor = new Map<string, SetBook[]>();
    for (const c of shelf) byAuthor.set(c.authorId, [...(byAuthor.get(c.authorId) ?? []), c]);
    const setOf = new Map<string, VolumeSet<SetBook>>();
    for (const books of byAuthor.values()) {
      for (const entry of groupVolumes(books)) if ('set' in entry) for (const v of entry.set.volumes) setOf.set(v.book.id, entry.set);
    }
    return setOf;
  }

  async findBySlug(slug: string, lang?: keyof typeof UI_LANGUAGE, contents?: number) {
    const collection = await this.prisma.collection.findUnique({
      where: { slug, status: 'PUBLISHED', author: { status: 'PUBLISHED' } },
      include: {
        author: {
          select: { slug: true, nameAz: true, nameRu: true, nameEn: true, bornYear: true, diedYear: true, diedBefore: true, period: true, wikidataId: true, portraitUrl: true, bioAz: lang === 'az', bioRu: lang === 'ru', bioEn: lang === 'en' },
        },
        works: {
          where: { status: 'PUBLISHED' },
          orderBy: { order: 'asc' },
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
            order: true,
            wordCount: true,
            sourceId: true,
          },
        },
        artworks: publishedArtworks,
      },
    });

    if (!collection) throw new NotFoundException('Collection not found');
    // The scanned books the collection was transcribed from
    const scans = await this.scans.forWorks(collection.id, collection.works);
    // The book's first lines, shown on its page where it has no description
    const language = lang ? UI_LANGUAGE[lang] : undefined;
    const load = (id: string) =>
      this.prisma.work.findUnique({
        where: { id },
        select: {
          body: true,
          genre: true,
          originalLang: true,
          ...(language && {
            translations: {
              where: { language, status: 'PUBLISHED' as const },
              orderBy: [{ isDefault: 'desc' as const }, { createdAt: 'asc' as const }],
              take: 1,
              select: { body: true, language: true },
            },
          }),
        },
      });
    let readable = collection.works[0] ? await load(collection.works[0].id) : null;
    // A play whose first part is only its cast list opens on its second
    if (readable?.genre === 'PLAY' && collection.works[1] && !openingLines(readable.body, false, true)) {
      readable = (await load(collection.works[1].id)) ?? readable;
    }
    const verse = readable?.genre === 'POEM';
    const play = readable?.genre === 'PLAY';
    const original = readable ? openingLines(readable.body, verse, play) : null;
    const opening = original && { ...original, lang: readable!.originalLang };
    const translations = (readable as { translations?: { body: string; language: Language }[] } | null)?.translations;
    const translation = readable?.originalLang !== language ? translations?.[0] : undefined;
    const translated = translation ? openingLines(translation.body, verse, play) : null;
    const openingTranslated = translated && { ...translated, lang: translation!.language };

    // A few divans run to thousands of poems; their contents stay titles only
    const incipits =
      language && collection.works.length <= INCIPIT_MAX_WORKS ? await this.incipits(collection.id, language) : null;
    const paged = contentsPage(collection.works.length, contents);
    const shown = paged ? collection.works.slice(paged.start, paged.end) : collection.works;
    const { bioAz, bioRu, bioEn, ...author } = collection.author;
    return {
      ...collection,
      author: { ...author, ...(lang && { about: aboutAuthor(lang === 'ru' ? bioRu : lang === 'en' ? bioEn : bioAz) }) },
      ...(paged && { contents: { page: paged.page, pages: paged.pages, start: paged.start, ...contentsSummary(collection.works) } }),
      // A play in parts: its acts or scenes, counted by the parts' titles
      ...(collection.isWhole && collection.genre === 'PLAY' && { parts: playParts(collection.works.map((w) => w.titleAz)) }),
      works: shown.map(({ sourceId: _, ...w }) => (incipits ? { ...w, incipit: incipits.get(w.id) ?? null } : w)),
      scans,
      opening,
      openingTranslated,
    };
  }

  /**
   * First line of each work, in `language` where a published translation exists, else in the
   * original. Only the head of each text is read: a book can hold hundreds of long works.
   */
  private async incipits(collectionId: string, language: Language) {
    const out = new Map<string, { line: string; lang: Language }>();
    const HEAD = 600;
    const [originals, translations] = await Promise.all([
      this.prisma.$queryRaw<{ id: string; lang: Language; head: string }[]>`
        SELECT id, "originalLang" AS lang, left(body, ${HEAD}::int) AS head
        FROM "Work" WHERE "collectionId" = ${collectionId} AND status = 'PUBLISHED'`,
      this.prisma.$queryRaw<{ id: string; lang: Language; head: string }[]>`
        SELECT DISTINCT ON (t."workId") t."workId" AS id, t.language AS lang, left(t.body, ${HEAD}::int) AS head
        FROM "Translation" t JOIN "Work" w ON w.id = t."workId"
        WHERE w."collectionId" = ${collectionId} AND w.status = 'PUBLISHED'
          AND t.language = ${language}::"Language" AND t.status = 'PUBLISHED'
        ORDER BY t."workId", t."isDefault" DESC, t."createdAt" ASC`,
    ]);
    for (const row of [...originals, ...translations]) {
      const line = firstLine(row.head);
      // Translations come second and replace the original's line
      if (line) out.set(row.id, { line, lang: row.lang });
    }
    return out;
  }

  /** Every part of a book, by id, address and title: what a signed-in reader's place in a long one is found by */
  async partsOf(slug: string, lang: keyof typeof UI_LANGUAGE = 'az') {
    const collection = await this.prisma.collection.findUnique({
      where: { slug, status: 'PUBLISHED', author: { status: 'PUBLISHED' } },
      select: {
        works: {
          where: { status: 'PUBLISHED' },
          orderBy: { order: 'asc' },
          select: { id: true, slug: true, titleAz: true, titleRu: lang === 'ru', titleEn: lang === 'en' },
        },
      },
    });
    if (!collection) throw new NotFoundException('Collection not found');
    return collection.works.map((w) => ({
      id: w.id,
      slug: w.slug,
      title: (lang === 'ru' ? w.titleRu : lang === 'en' ? w.titleEn : null) ?? w.titleAz,
    }));
  }

  async create(dto: CreateCollectionDto) {
    const author = await this.prisma.author.findUnique({ where: { id: dto.authorId }, select: { slug: true } });
    if (!author) throw new BadRequestException('Unknown author');
    const slug = await uniqueSlug(
      slugify(dto.titleAz) || `${author.slug}-kitab`,
      async (candidate) => (await this.prisma.collection.count({ where: { slug: candidate } })) > 0,
      author.slug,
    );
    return this.prisma.collection.create({
      data: { ...collectionFields(dto), slug } as Prisma.CollectionUncheckedCreateInput,
    });
  }

  async update(id: string, dto: UpdateCollectionDto) {
    return this.prisma.collection.update({
      where: { id },
      data: collectionFields(dto),
    });
  }
}

const COLLECTION_FIELDS = [
  'titleAz', 'titleRu', 'titleFa', 'titleEn', 'authorId', 'year', 'yearApprox', 'originalLang', 'genre',
  'descriptionAz', 'descriptionRu', 'order',
] as const satisfies readonly (keyof CreateCollectionDto)[];

/** Only the columns an editor may set, whatever else the object carries */
function collectionFields(dto: Partial<CreateCollectionDto>) {
  return Object.fromEntries(COLLECTION_FIELDS.filter((k) => dto[k] !== undefined).map((k) => [k, dto[k]]));
}
