import { NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { retireReplaced } from '../../../../packages/parser/src/importers/retire';
import { WorksService } from './works.service';

/**
 * The parser's import takes down works that another file replaced; what matters is what the API
 * then answers at the old address, so the two are tested together, against a real Postgres
 * (TEST_DATABASE_URL, see catalog.db.spec.ts). Each test's transaction is rolled back.
 */
const url = process.env.TEST_DATABASE_URL;

class Rollback extends Error {}

describe.skipIf(!url)('works replaced by another file', () => {
  let prisma: PrismaClient;
  beforeAll(() => {
    prisma = new PrismaClient({ datasources: { db: { url } } });
  });
  afterAll(() => prisma.$disconnect());

  type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];
  type Status = 'PUBLISHED' | 'DRAFT';

  /** A kept work that lists `old` as replaced, the replaced work, and a third with nothing to do with them */
  const library = (
    kept: { status?: Status; author?: Status },
    test: (t: { tx: Tx; tag: string; keptId: string; service: WorksService; statusOf: (name: string) => Promise<string> }) => Promise<void>,
  ) =>
    prisma
      .$transaction(
        async (tx) => {
          const tag = `replaced-spec-${Date.now()}`;
          const author = await tx.author.create({ data: { slug: `${tag}-a`, nameAz: 'A', status: kept.author ?? 'PUBLISHED' } });
          const work = (name: string, status: Status, previousSlugs: string[] = []) =>
            tx.work.create({
              data: {
                slug: `${tag}-${name}`,
                titleAz: name,
                body: 'bir iki',
                originalLang: 'AZ_LATIN',
                genre: 'POEM',
                authorId: author.id,
                status,
                previousSlugs: previousSlugs.map((s) => `${tag}-${s}`),
              },
            });
          const { id: keptId } = await work('kept', kept.status ?? 'PUBLISHED', ['old']);
          await work('old', 'PUBLISHED', ['older']);
          await work('other', 'PUBLISHED');
          const statusOf = async (name: string) =>
            (await tx.work.findUniqueOrThrow({ where: { slug: `${tag}-${name}` } })).status;
          await test({ tx, tag, keptId, service: new WorksService(tx as any, {} as any, {} as any), statusOf });
          throw new Rollback();
        },
        { timeout: 60_000, maxWait: 20_000 },
      )
      .catch((error) => {
        if (!(error instanceof Rollback)) throw error;
      });

  it('are archived, and their addresses lead to the kept work', () =>
    library({}, async ({ tx, tag, keptId, service, statusOf }) => {
      expect(await retireReplaced(tx, keptId, [`${tag}-old`])).toEqual([`${tag}-old`]);
      expect(await statusOf('old')).toBe('ARCHIVED');
      expect(await statusOf('other')).toBe('PUBLISHED');
      await expect(service.findBySlug(`${tag}-old`)).rejects.toThrow(NotFoundException);
      expect(await service.resolveSlug(`${tag}-old`)).toEqual({ slug: `${tag}-kept` });
      // An address the replaced work had before, too
      expect(await service.resolveSlug(`${tag}-older`)).toEqual({ slug: `${tag}-kept` });
      // The next import finds nothing left to do
      expect(await retireReplaced(tx, keptId, [`${tag}-old`])).toEqual([]);
    }));

  it.each([{ status: 'DRAFT' }, { author: 'DRAFT' }] as const)(
    'stay up while readers cannot see the kept work: %o',
    (kept) =>
      library(kept, async ({ tx, tag, keptId, statusOf }) => {
        expect(await retireReplaced(tx, keptId, [`${tag}-old`])).toEqual([]);
        expect(await statusOf('old')).toBe('PUBLISHED');
      }),
  );

  it('are only named by a dry run', () =>
    library({}, async ({ tx, tag, keptId, statusOf }) => {
      expect(await retireReplaced(tx, keptId, [`${tag}-old`], { dryRun: true })).toEqual([`${tag}-old`]);
      expect(await statusOf('old')).toBe('PUBLISHED');
    }));

  it('never include the kept work itself', () =>
    library({}, async ({ tx, tag, keptId, statusOf }) => {
      expect(await retireReplaced(tx, keptId, [`${tag}-kept`])).toEqual([]);
      expect(await statusOf('kept')).toBe('PUBLISHED');
    }));
});
