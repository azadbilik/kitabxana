import type { Prisma } from '@prisma/client';

/**
 * Takes down the pages of works that another file has replaced (its `previousSlugs`): while such
 * a row is published it answers at its own address, and the redirect to the kept work never runs.
 * The row is archived, not deleted, and the addresses that led to it now lead to the kept work.
 *
 * Nothing is taken down until readers can see the kept work, or its text would be nowhere.
 * Returns the slugs archived (with `dryRun`, those that would be).
 */
export async function retireReplaced(
  db: Prisma.TransactionClient,
  keptId: string,
  replacedSlugs: string[],
  opts: { dryRun?: boolean } = {},
): Promise<string[]> {
  if (!replacedSlugs.length) return [];
  const rows = await db.work.findMany({
    where: { slug: { in: replacedSlugs }, id: { not: keptId }, status: 'PUBLISHED' },
    select: { id: true, slug: true, previousSlugs: true },
    orderBy: { slug: 'asc' },
  });
  if (!rows.length) return [];

  const kept = await db.work.findUniqueOrThrow({
    where: { id: keptId },
    select: { slug: true, status: true, previousSlugs: true, author: { select: { status: true } } },
  });
  if (kept.status !== 'PUBLISHED' || kept.author.status !== 'PUBLISHED') return [];

  if (!opts.dryRun) {
    // The redirects first: stopped halfway, the next import still finds the rows to archive
    const inherited = rows.flatMap((r) => [r.slug, ...r.previousSlugs]);
    await db.work.update({
      where: { id: keptId },
      data: { previousSlugs: [...new Set([...kept.previousSlugs, ...inherited])].filter((s) => s !== kept.slug) },
    });
    await db.work.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { status: 'ARCHIVED' } });
  }
  return rows.map((r) => r.slug);
}
