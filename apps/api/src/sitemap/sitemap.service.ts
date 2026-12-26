import { Injectable } from '@nestjs/common';
import { bookLocales, workLocales } from '@irs-az/shared';
import { PrismaService } from '../prisma/prisma.service';

const select = { slug: true, updatedAt: true } as const;
const published = { status: 'PUBLISHED' } as const;
const byPublishedAuthor = { ...published, author: published } as const;
/** The full list is tens of thousands of rows; crawlers and the hourly IndexNow job share one read */
const TTL_MS = 10 * 60_000;

@Injectable()
export class SitemapService {
  constructor(private prisma: PrismaService) {}

  private cached: { at: number; value: ReturnType<SitemapService['load']> } | null = null;

  /** Slugs + last-modified dates of every published entity, for the web sitemap. */
  entries() {
    if (!this.cached || Date.now() - this.cached.at > TTL_MS) {
      const value = this.load();
      this.cached = { at: Date.now(), value };
      // A failed read is not kept
      value.catch(() => {
        if (this.cached?.value === value) this.cached = null;
      });
    }
    return this.cached.value;
  }

  private async load() {
    const [authors, collections, works, translations, blog] = await this.prisma.$transaction([
      this.prisma.author.findMany({
        where: published,
        select: { ...select, _count: { select: { works: { where: published } } } },
      }),
      this.prisma.collection.findMany({
        where: byPublishedAuthor,
        select: { ...select, titleRu: true, titleEn: true },
      }),
      this.prisma.work.findMany({
        where: byPublishedAuthor,
        select: { ...select, id: true, originalLang: true },
      }),
      // Read on their own, not nested in the works: a nested read binds every work's id, and
      // Postgres takes at most 32,767 of them in one statement
      this.prisma.translation.findMany({
        where: { ...published, language: { in: ['RU', 'EN'] }, work: byPublishedAuthor },
        select: { workId: true, language: true },
      }),
      this.prisma.blogPost.findMany({ where: published, select }),
    ]);
    const languages = new Map<string, (typeof translations)[number]['language'][]>();
    for (const { workId, language } of translations) {
      const known = languages.get(workId);
      if (known) known.push(language);
      else languages.set(workId, [language]);
    }
    return {
      // `works`: whether the author's filtered works page exists
      authors: authors.map(({ _count, ...a }) => ({ ...a, works: _count.works > 0 })),
      // Each book lists the locales it has a title in: its page is noindex in the others
      collections: collections.map(({ titleRu, titleEn, ...c }) => ({ ...c, locales: bookLocales({ titleRu, titleEn }) })),
      // Each work lists the locales whose page has text in that language
      works: works.map(({ id, originalLang, ...w }) => ({
        ...w,
        locales: workLocales(originalLang, languages.get(id) ?? []),
      })),
      blog,
    };
  }
}
