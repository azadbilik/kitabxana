import { describe, expect, it, vi } from 'vitest';
import { SitemapService } from './sitemap.service';

const updatedAt = new Date('2026-12-15');

function service() {
  const findMany = (rows: unknown[]) => vi.fn().mockResolvedValue(rows);
  const prisma = {
    $transaction: (reads: Promise<unknown>[]) => Promise.all(reads),
    author: { findMany: findMany([{ slug: 'a', updatedAt, _count: { works: 0 } }]) },
    collection: { findMany: findMany([]) },
    work: {
      findMany: findMany([
        { id: '1', slug: 'translated', updatedAt, originalLang: 'AZ_LATIN' },
        { id: '2', slug: 'plain', updatedAt, originalLang: 'AZ_LATIN' },
      ]),
    },
    translation: {
      findMany: findMany([
        { workId: '1', language: 'RU' },
        { workId: '1', language: 'EN' },
      ]),
    },
    blogPost: { findMany: findMany([]) },
  };
  return { prisma, sitemap: new SitemapService(prisma as never) };
}

describe('sitemap entries', () => {
  it('lists a work in the languages it has text in, without its id', async () => {
    const { works, authors } = await service().sitemap.entries();
    expect(works).toEqual([
      { slug: 'translated', updatedAt, locales: ['az', 'ru', 'en'] },
      { slug: 'plain', updatedAt, locales: ['az'] },
    ]);
    expect(authors).toEqual([{ slug: 'a', updatedAt, works: false }]);
  });

  it('never nests translations in the works read: it would bind one variable per work', async () => {
    const { prisma, sitemap } = service();
    await sitemap.entries();
    expect(prisma.work.findMany.mock.calls[0][0].select).not.toHaveProperty('translations');
  });
});
