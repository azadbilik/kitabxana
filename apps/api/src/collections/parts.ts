import type { PrismaService } from '../prisma/prisma.service';

/** What a play's parts are: acts (pərdə, or məclis in the older plays), tableaux (şəkil, картина; not scenes) or parts (hissə) */
export type PartUnit = 'act' | 'majlis' | 'tableau' | 'part';

const UNITS: [PartUnit, RegExp][] = [
  ['act', /pərdə/i],
  ['majlis', /məclis/i],
  ['tableau', /şəkil/i],
  ['part', /hissə/i],
];

/**
 * How a play in parts is counted, from its parts' titles: the unit its parts are named by
 * («Birinci pərdə», «Əvvəlinci məclis», «I şəkil») and how many there are. The cast list,
 * a prologue or an epilogue is not counted, and a part split further («Üçüncü məclis,
 * birinci pərdə») counts once. A play whose parts carry no such word counts every part
 */
export function playParts(titles: string[]): { unit: PartUnit; count: number } {
  let best: { unit: PartUnit; count: number } | null = null;
  for (const [unit, word] of UNITS) {
    const heads = new Set(
      titles.map((t) => t.split(',')[0].trim().toLocaleLowerCase('az')).filter((head) => word.test(head)),
    );
    if (heads.size > (best?.count ?? 0)) best = { unit, count: heads.size };
  }
  return best ?? { unit: 'part', count: titles.length };
}

/** Adds `parts` to the books that are one play in parts (isWhole, genre PLAY); one query for all of them */
export async function withPlayParts<T extends { id: string; genre: string; isWhole: boolean }>(
  prisma: PrismaService,
  books: T[],
): Promise<(T & { parts?: { unit: PartUnit; count: number } })[]> {
  const plays = books.filter((b) => b.isWhole && b.genre === 'PLAY').map((b) => b.id);
  if (!plays.length) return books;
  const works = await prisma.work.findMany({
    where: { collectionId: { in: plays }, status: 'PUBLISHED' },
    select: { collectionId: true, titleAz: true },
  });
  const titles = new Map<string, string[]>();
  for (const w of works) titles.set(w.collectionId!, [...(titles.get(w.collectionId!) ?? []), w.titleAz]);
  return books.map((b) => (titles.has(b.id) ? { ...b, parts: playParts(titles.get(b.id)!) } : b));
}
