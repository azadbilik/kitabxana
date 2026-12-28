import * as fs from 'fs';
import * as path from 'path';
import { Command } from 'commander';
import matter from 'gray-matter';
import { disconnectDb, getDb } from '../importers/db';
import type { AuthorFrontmatter, CollectionFrontmatter, TranslationFrontmatter, WorkFrontmatter } from '../types';

const DATA = path.resolve(__dirname, '../../data');

interface Md<T> {
  file: string;
  fm: T;
  body: string;
}

interface Finding {
  /** What to pass to `import-md --type` to bring it in */
  type: 'authors' | 'collections' | 'works' | 'translations';
  slug: string;
  author?: string;
  file: string;
  /** `missing`: no row. Otherwise the fields whose value in the file isn't the one in the database */
  fields: string[];
}

function load<T>(dir: string): Md<T>[] {
  const root = path.join(DATA, dir);
  if (!fs.existsSync(root)) return [];
  return (fs.readdirSync(root, { recursive: true }) as string[])
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const { data, content } = matter(fs.readFileSync(path.join(root, f), 'utf-8'));
      return { file: path.join(dir, f), fm: data as T, body: content.trim() };
    });
}

const text = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v));

/** Names of the fields whose two values differ; null, undefined and '' are the same nothing */
function differing(pairs: Record<string, [file: unknown, db: unknown]>): string[] {
  return Object.keys(pairs).filter((k) => text(pairs[k][0]) !== text(pairs[k][1]));
}

/**
 * The content files against the database, in the fields import-md writes. A correction that is
 * only committed changes nothing on the site: this lists what still waits for an import.
 * Reads only.
 */
async function findDifferences(only?: string): Promise<Finding[]> {
  const db = getDb();
  const out: Finding[] = [];

  const authors = new Map((await db.author.findMany()).map((a) => [a.slug, a]));
  for (const { file, fm, body } of load<AuthorFrontmatter & { bioRu?: string; bioEn?: string }>('authors')) {
    if (only && fm.slug !== only) continue;
    const row = authors.get(fm.slug);
    out.push({
      type: 'authors', slug: fm.slug, file,
      fields: !row ? ['missing'] : differing({
        nameAz: [fm.nameAz, row.nameAz],
        nameRu: [fm.nameRu, row.nameRu],
        nameEn: [fm.nameEn, row.nameEn],
        bornYear: [fm.bornYear, row.bornYear],
        diedYear: [fm.diedYear, row.diedYear],
        type: [fm.type, row.type],
        period: [fm.period, row.period],
        bioAz: [body, row.bioAz],
        bioRu: [fm.bioRu, row.bioRu],
        // import-md leaves the English bio alone when the file has none
        bioEn: [fm.bioEn ?? row.bioEn, row.bioEn],
      }),
    });
  }

  const collections = new Map(
    (await db.collection.findMany({ include: { author: { select: { slug: true } } } })).map((c) => [c.slug, c]),
  );
  for (const { file, fm, body } of load<CollectionFrontmatter>('collections')) {
    if (only && fm.authorSlug !== only) continue;
    const row = collections.get(fm.slug);
    out.push({
      type: 'collections', slug: fm.slug, author: fm.authorSlug, file,
      fields: !row ? ['missing'] : differing({
        author: [fm.authorSlug, row.author?.slug],
        titleAz: [fm.titleAz, row.titleAz],
        titleRu: [fm.titleRu, row.titleRu],
        titleEn: [fm.titleEn, row.titleEn],
        description: [body, row.descriptionAz],
        order: [fm.order, row.order],
      }),
    });
  }

  const works = await db.work.findMany({
    select: {
      id: true, slug: true, sourceId: true, previousSlugs: true, titleAz: true, titleRu: true, titleEn: true, body: true,
      form: true, genre: true, originalLang: true, order: true,
      author: { select: { slug: true } }, collection: { select: { slug: true } },
    },
  });
  type Row = (typeof works)[number];
  const bySource = new Map(works.filter((w) => w.sourceId).map((w) => [w.sourceId!, w]));
  // The current holder of a slug wins over a work that used to have it
  const bySlug = new Map<string, Row>();
  for (const w of works) for (const old of w.previousSlugs) bySlug.set(old, w);
  for (const w of works) bySlug.set(w.slug, w);

  for (const { file, fm, body } of load<WorkFrontmatter>('works')) {
    if (only && fm.authorSlug !== only) continue;
    const row = (fm.sourceId ? bySource.get(fm.sourceId) : undefined) ?? bySlug.get(fm.slug);
    out.push({
      type: 'works', slug: fm.slug, author: fm.authorSlug, file,
      fields: !row ? ['missing'] : differing({
        slug: [fm.slug, row.slug],
        text: [body, row.body.trim()],
        titleAz: [fm.titleAz, row.titleAz],
        titleRu: [fm.titleRu, row.titleRu],
        titleEn: [fm.titleEn, row.titleEn],
        author: [fm.authorSlug, row.author.slug],
        collection: [fm.collectionSlug, row.collection?.slug],
        form: [fm.form, row.form],
        genre: [fm.genre ?? 'POEM', row.genre],
        originalLang: [fm.originalLang, row.originalLang],
        order: [fm.order, row.order],
      }),
    });
  }

  const translations = await db.translation.findMany({
    select: { workId: true, language: true, type: true, translator: true, body: true },
  });
  const key = (workId: string, t: { language: string; type: string; translator?: string | null }) =>
    [workId, t.language, t.type, t.translator ?? ''].join('|');
  const bodies = new Map<string, string[]>();
  for (const t of translations) {
    const k = key(t.workId, t);
    bodies.set(k, [...(bodies.get(k) ?? []), t.body.trim()]);
  }
  for (const { file, fm, body } of load<TranslationFrontmatter>('translations')) {
    const work = bySlug.get(fm.workSlug) ?? bySource.get(fm.workSlug);
    if (only && work?.author.slug !== only) continue;
    const have = work && bodies.get(key(work.id, fm));
    out.push({
      type: 'translations', slug: `${fm.workSlug} / ${fm.language}`, author: work?.author.slug, file,
      fields: !have ? ['missing'] : have.includes(body) ? [] : ['text'],
    });
  }

  return out.filter((f) => f.fields.length > 0);
}

export const dbDiffCommand = new Command('db-diff')
  .description('List content files whose author, book, work or translation is missing from the database or differs from it (reads only)')
  .option('--author <slug>', 'Only this author')
  .option('--full', 'Name every file; otherwise the first 20 of each kind')
  .option('--json <file>', 'Also write the list to this file')
  .action(async (opts: { author?: string; full?: boolean; json?: string }) => {
    try {
      const found = await findDifferences(opts.author);
      if (opts.json) fs.writeFileSync(opts.json, JSON.stringify(found, null, 1));
      if (found.length === 0) {
        console.log('Every content file is in the database as it is.');
        return;
      }
      for (const type of ['authors', 'collections', 'works', 'translations'] as const) {
        const list = found.filter((f) => f.type === type);
        if (list.length === 0) continue;
        const counts = new Map<string, number>();
        for (const f of list) for (const x of f.fields) counts.set(x, (counts.get(x) ?? 0) + 1);
        const summary = [...counts].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');
        console.log(`\n${type}: ${list.length} differ (${summary})`);
        for (const f of opts.full ? list : list.slice(0, 20)) console.log(`  ${f.slug}: ${f.fields.join(', ')}`);
        if (!opts.full && list.length > 20) console.log(`  … ${list.length - 20} more (--full)`);
      }
      // For a release script: something committed is not in the database
      process.exitCode = 1;
    } finally {
      await disconnectDb();
    }
  });
