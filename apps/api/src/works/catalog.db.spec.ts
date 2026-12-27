import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WorksService } from './works.service';

/**
 * The homepage catalog tiles against a real Postgres: catalog() is one SQL query, so a mock
 * would test nothing. Runs when TEST_DATABASE_URL names a migrated database:
 *
 *   TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/a11y pnpm --dir apps/api test catalog
 *
 * Everything happens inside one transaction that is rolled back, and the numbers are compared
 * with what the database held before, so it leaves nothing behind and works on a seeded library.
 */
const url = process.env.TEST_DATABASE_URL;
const FORMS = ['GHAZAL', 'MASNAVI', 'RUBAI', 'QASIDA', 'FREE_VERSE'] as const;
const GENRES = ['POEM', 'PROSE', 'PLAY'] as const;

class Rollback extends Error {}

describe.skipIf(!url)('the homepage catalog tiles', () => {
  // Opened in beforeAll: a skipped suite's body still runs, and without a URL there is no client to make
  let prisma: PrismaClient;
  beforeAll(() => {
    prisma = new PrismaClient({ datasources: { db: { url } } });
  });
  afterAll(() => prisma.$disconnect());

  /** A service reading through the open transaction; each has its own list of books in parts */
  const serviceOn = (tx: object) => {
    const db = new Proxy(tx, {
      // findAll asks for a page and its total together: inside a transaction, one after the other
      get: (target, prop) =>
        prop === '$transaction' ? (queries: Promise<unknown>[]) => Promise.all(queries) : Reflect.get(target, prop),
    });
    return new WorksService(db as any, {} as any, {} as any);
  };

  /** The tiles, and the total of the list each tile opens */
  const counts = async (tx: object) => {
    const service = serviceOn(tx);
    const listTotal = async (filter: object) =>
      ((await service.findAll({ books: 'whole', limit: 1, ...filter } as any)) as { meta: { total: number } }).meta.total;
    const catalog = await service.catalog();
    const tiles: Record<string, number> = { works: catalog.works };
    const lists: Record<string, number> = { works: await listTotal({}) };
    for (const form of FORMS) {
      tiles[form] = catalog.forms[form] ?? 0;
      lists[form] = await listTotal({ form });
    }
    for (const genre of GENRES) {
      tiles[genre] = catalog.genres[genre] ?? 0;
      lists[genre] = await listTotal({ genre });
    }
    return { tiles, lists };
  };

  it('count what the list each tile opens counts', async () => {
    let before!: Awaited<ReturnType<typeof counts>>;
    let after!: Awaited<ReturnType<typeof counts>>;
    let filters!: Awaited<ReturnType<WorksService['authorFilters']>>;
    let hiddenFilters!: typeof filters;

    await prisma
      .$transaction(
        async (tx) => {
          before = await counts(tx);

          const tag = `catalog-spec-${Date.now()}`;
          const author = await tx.author.create({ data: { slug: `${tag}-a`, nameAz: 'A', status: 'PUBLISHED' } });
          const hidden = await tx.author.create({ data: { slug: `${tag}-d`, nameAz: 'D', status: 'DRAFT' } });
          const book = (name: string, isWhole: boolean) =>
            tx.collection.create({ data: { slug: `${tag}-${name}`, titleAz: name, authorId: author.id, isWhole, status: 'PUBLISHED' } });
          const mixed = await book('mixed', true);
          const lateStart = await book('late-start', true);
          const divan = await book('divan', false);

          let n = 0;
          const work = (data: {
            form?: (typeof FORMS)[number];
            genre?: (typeof GENRES)[number];
            status?: 'PUBLISHED' | 'DRAFT';
            authorId?: string;
            collectionId?: string;
            order?: number;
          }) =>
            tx.work.create({
              data: {
                slug: `${tag}-w${++n}`,
                titleAz: `w${n}`,
                body: 'bir iki',
                originalLang: 'AZ_LATIN',
                authorId: author.id,
                genre: 'POEM',
                status: 'PUBLISHED',
                ...data,
              },
            });

          // On its own
          await work({ form: 'GHAZAL' });
          // Not for readers: a draft, and a published work of an author who isn't
          await work({ form: 'GHAZAL', status: 'DRAFT' });
          await work({ form: 'RUBAI', authorId: hidden.id });
          // One work in parts of different kinds: once, as its first part
          await work({ form: 'GHAZAL', collectionId: mixed.id, order: 2 });
          await work({ form: 'MASNAVI', collectionId: mixed.id, order: 1 });
          await work({ genre: 'PROSE', collectionId: mixed.id, order: 3 });
          // Its first part is a draft: the first one readers see stands for it
          await work({ form: 'QASIDA', collectionId: lateStart.id, order: 1, status: 'DRAFT' });
          await work({ form: 'RUBAI', collectionId: lateStart.id, order: 2 });
          await work({ form: 'FREE_VERSE', collectionId: lateStart.id, order: 3 });
          // A collection of separate works: each counts
          await work({ form: 'QASIDA', collectionId: divan.id, order: 1 });
          await work({ form: 'QASIDA', collectionId: divan.id, order: 2 });

          after = await counts(tx);
          filters = await serviceOn(tx).authorFilters(author.slug);
          hiddenFilters = await serviceOn(tx).authorFilters(hidden.slug);
          throw new Rollback();
        },
        { timeout: 60_000, maxWait: 20_000 },
      )
      .catch((error) => {
        if (!(error instanceof Rollback)) throw error;
      });

    const added = (which: 'tiles' | 'lists') =>
      Object.fromEntries(Object.keys(after[which]).map((key) => [key, after[which][key] - before[which][key]]));

    expect(added('tiles')).toEqual({
      works: 5,
      GHAZAL: 1,
      MASNAVI: 1,
      RUBAI: 1,
      QASIDA: 2,
      FREE_VERSE: 0,
      POEM: 5,
      PROSE: 0,
      PLAY: 0,
    });
    expect(added('tiles')).toEqual(added('lists'));
    // The author's page offers exactly the filters whose lists the works above were added to
    const filled = (keys: readonly string[]) => keys.filter((key) => added('lists')[key] > 0).sort();
    expect(filters.forms.sort()).toEqual(filled(FORMS));
    expect(filters.genres.sort()).toEqual(filled(GENRES));
    expect(hiddenFilters).toEqual({ genres: [], forms: [] });
    // And on the library as it stood: every tile is its list's total
    expect(before.tiles).toEqual(before.lists);
  }, 90_000);
});
