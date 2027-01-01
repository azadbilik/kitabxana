import * as fs from 'fs';
import * as path from 'path';
import matter from 'gray-matter';
import { getDb, newStatus, statusUpdate } from './db';
import { renderMarkdown } from '../utils/markdown';
import type { AuthorFrontmatter } from '../types';

const AUTHORS_DIR = path.resolve(__dirname, '../../data/authors');

interface AuthorMd {
  frontmatter: AuthorFrontmatter & { bioRu?: string; bioEn?: string; bioSources?: Record<string, { wiki: string; title: string }> };
  bioAz: string;
  filePath: string;
}

function loadAuthorFiles(): AuthorMd[] {
  if (!fs.existsSync(AUTHORS_DIR)) return [];

  return fs
    .readdirSync(AUTHORS_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const filePath = path.join(AUTHORS_DIR, f);
      const raw = fs.readFileSync(filePath, 'utf-8');
      const { data, content } = matter(raw);
      return {
        frontmatter: data as AuthorMd['frontmatter'],
        bioAz: content.trim(),
        filePath,
      };
    });
}

export async function importAuthors(opts: {
  dryRun?: boolean;
  force?: boolean;
  authorSlug?: string;
  publish?: boolean;
}) {
  const db = getDb();
  const files = loadAuthorFiles();
  const filtered = opts.authorSlug
    ? files.filter((f) => f.frontmatter.slug === opts.authorSlug)
    : files;

  console.log(`Importing ${filtered.length} author(s)...`);

  for (const { frontmatter: fm, bioAz } of filtered) {
    const bioAzHtml = bioAz ? renderMarkdown(bioAz) : null;
    const bioRuHtml = fm.bioRu ? renderMarkdown(fm.bioRu) : null;

    if (opts.dryRun) {
      console.log(`  [DRY RUN] Would upsert author: ${fm.slug} (${fm.nameAz})`);
      continue;
    }

    // Portrait fields only when the file has them, so one set in the admin isn't wiped
    const portrait = fm.portraitUrl
      ? { portraitUrl: fm.portraitUrl, portraitSource: fm.portraitSource ?? null, portraitCredit: fm.portraitCredit ?? null }
      : {};

    await db.author.upsert({
      where: { slug: fm.slug },
      create: {
        slug: fm.slug,
        nameAz: fm.nameAz,
        nameRu: fm.nameRu ?? null,
        nameFa: fm.nameFa ?? null,
        nameEn: fm.nameEn ?? null,
        bornYear: fm.bornYear ?? null,
        bornYearApprox: fm.bornYearApprox ?? false,
        diedYear: fm.diedYear ?? null,
        diedYearApprox: fm.diedYearApprox ?? false,
        diedBefore: fm.diedBefore ?? null,
        bornPlace: fm.bornPlace ?? null,
        diedPlace: fm.diedPlace ?? null,
        type: fm.type,
        period: fm.period ?? null,
        writingLangs: fm.writingLangs ?? [],
        bioAz: bioAz || null,
        bioRu: fm.bioRu ?? null,
        bioEn: fm.bioEn ?? null,
        ...(fm.bioSources && { bioSources: fm.bioSources }),
        ...portrait,
        wikidataId: fm.wikidataId ?? null,
        status: newStatus(opts, fm.status),
      },
      update: {
        nameAz: fm.nameAz,
        nameRu: fm.nameRu ?? null,
        nameFa: fm.nameFa ?? null,
        nameEn: fm.nameEn ?? null,
        bornYear: fm.bornYear ?? null,
        bornYearApprox: fm.bornYearApprox ?? false,
        diedYear: fm.diedYear ?? null,
        diedYearApprox: fm.diedYearApprox ?? false,
        diedBefore: fm.diedBefore ?? null,
        bornPlace: fm.bornPlace ?? null,
        diedPlace: fm.diedPlace ?? null,
        type: fm.type,
        period: fm.period ?? null,
        writingLangs: fm.writingLangs ?? [],
        bioAz: bioAz || null,
        bioRu: fm.bioRu ?? null,
        // Only when the file has one, so an English bio set elsewhere isn't wiped
        ...(fm.bioEn && { bioEn: fm.bioEn }),
        ...(fm.bioSources && { bioSources: fm.bioSources }),
        ...portrait,
        // Only when the file has one, so an ID set elsewhere isn't wiped
        ...(fm.wikidataId && { wikidataId: fm.wikidataId }),
        ...statusUpdate(opts),
      },
    });

    console.log(`  Upserted author: ${fm.slug}`);
  }
}
