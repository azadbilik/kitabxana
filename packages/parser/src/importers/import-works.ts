import * as fs from 'fs';
import * as path from 'path';
import matter from 'gray-matter';
import { findWork, getDb, newStatus, statusUpdate } from './db';
import { renderMarkdown } from '../utils/markdown';
import type { WorkFrontmatter } from '../types';

const WORKS_DIR = path.resolve(__dirname, '../../data/works');

interface WorkMd {
  frontmatter: WorkFrontmatter;
  body: string;
  filePath: string;
}

function loadWorkFiles(): WorkMd[] {
  if (!fs.existsSync(WORKS_DIR)) return [];
  const results: WorkMd[] = [];

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.md')) {
        const raw = fs.readFileSync(full, 'utf-8');
        const { data, content } = matter(raw);
        results.push({
          frontmatter: data as WorkFrontmatter,
          body: content.trim(),
          filePath: full,
        });
      }
    }
  }

  walk(WORKS_DIR);
  return results;
}

export async function importWorks(opts: {
  dryRun?: boolean;
  authorSlug?: string;
  publish?: boolean;
  /** Only works whose sourceId starts with this (one book's import) */
  sourceStem?: string;
}) {
  const db = getDb();
  const files = loadWorkFiles();
  const byAuthor = opts.authorSlug
    ? files.filter((f) => f.frontmatter.authorSlug === opts.authorSlug)
    : files;
  const filtered = opts.sourceStem
    ? byAuthor.filter((f) => f.frontmatter.sourceId?.startsWith(opts.sourceStem!))
    : byAuthor;

  console.log(`Importing ${filtered.length} work(s)...`);

  for (const { frontmatter: fm, body } of filtered) {
    // Resolve author
    const author = await db.author.findUnique({ where: { slug: fm.authorSlug } });
    if (!author) {
      console.warn(`  Skipping work ${fm.slug}: author "${fm.authorSlug}" not found`);
      continue;
    }

    // Resolve collection (optional)
    let collectionId: string | null = null;
    if (fm.collectionSlug) {
      const collection = await db.collection.findUnique({
        where: { slug: fm.collectionSlug },
      });
      if (collection) {
        collectionId = collection.id;
      } else {
        console.warn(`  Warning: collection "${fm.collectionSlug}" not found for work ${fm.slug}`);
      }
    }

    const bodyHtml = body ? renderMarkdown(body) : null;

    if (opts.dryRun) {
      console.log(`  [DRY RUN] Would upsert work: ${fm.slug} (author: ${fm.authorSlug})`);
      continue;
    }

    const data = {
      titleAz: fm.titleAz,
      titleRu: fm.titleRu ?? null,
      titleFa: fm.titleFa ?? null,
      titleEn: fm.titleEn ?? null,
      body,
      bodyHtml,
      originalLang: fm.originalLang,
      scriptDirection: fm.scriptDirection ?? 'LTR',
      genre: fm.genre ?? 'POEM',
      form: fm.form ?? null,
      year: fm.year ?? null,
      yearApprox: fm.yearApprox ?? false,
      order: fm.order ?? null,
      authorId: author.id,
      collectionId,
      sourceNote: fm.sourceNote ?? null,
      sourceId: fm.sourceId ?? null,
      sameTextAs: fm.sameTextAs ?? [],
    };

    // Match on the stable import key first, so a renamed slug updates the same row.
    // Rows imported before sourceId existed are adopted by their source URL.
    const existing =
      (fm.sourceId && (await findWork(fm.sourceId))) ||
      (fm.sourceId && fm.sourceNote &&
        (await db.work.findFirst({ where: { sourceId: null, sourceNote: fm.sourceNote } }))) ||
      (await findWork(fm.slug));

    // A slug match must not take over a row that belongs to another source
    if (existing && fm.sourceId && existing.sourceId && existing.sourceId !== fm.sourceId) {
      console.warn(`  Skipping work ${fm.slug}: slug is taken by ${existing.sourceId}`);
      continue;
    }

    // Old URLs that redirect here: a renamed slug, and the slugs of works this file replaced
    const redirects = (prior: string[]) =>
      [...new Set([...prior, ...(fm.previousSlugs ?? [])])].filter((s) => s !== fm.slug);

    if (existing) {
      const prior = existing.slug !== fm.slug ? [...existing.previousSlugs, existing.slug] : existing.previousSlugs;
      await db.work.update({
        where: { id: existing.id },
        data: {
          ...data,
          ...statusUpdate(opts, fm.hold),
          slug: fm.slug,
          previousSlugs: redirects(prior),
        },
      });
    } else {
      await db.work.create({
        data: { ...data, slug: fm.slug, previousSlugs: redirects([]), status: newStatus(opts, fm.status, fm.hold) },
      });
    }

    console.log(`  Upserted work: ${fm.slug}`);
  }
}
