import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { api, notFoundOn404 } from '@/lib/api';
import { bookCount } from '@/lib/books';
import { localized } from '@/lib/locale';
import { breadcrumbLd, pageMetadata } from '@/lib/seo';
import { localePath } from '@/lib/i18n';
import { getLabels } from '@/lib/labels';
import { findSet, setTitle } from '@/lib/volume-sets';
import { JsonLd } from '@/components/seo/JsonLd';
import { ShelfItem } from '@/components/works/Shelf';
import { clothSequence } from '@/components/works/BookCover';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ locale: string; slug: string; set: string }>;
}

async function load(slug: string, key: string) {
  const author = await api.getAuthorPage(slug).catch(notFoundOn404);
  const set = findSet(author.collections, key);
  if (!set) notFound();
  return { author, set };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug, set: key } = await params;
  const { author, set } = await load(slug, key);
  const name = localized(author, 'name', locale) ?? author.nameAz;
  return pageMetadata({ locale, path: `/authors/${slug}/sets/${key}`, title: `${setTitle(set, locale)} · ${name}` });
}

/** The volumes of one numbered edition of an author, which their page shows as one cover */
export default async function VolumeSetPage({ params }: Props) {
  const { locale, slug, set: key } = await params;
  const { author, set } = await load(slug, key);
  const [nav, reading, home, labels] = await Promise.all([
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'reading' }),
    getTranslations({ locale, namespace: 'home' }),
    getLabels(locale),
  ]);
  const name = localized(author, 'name', locale) ?? author.nameAz;
  const title = setTitle(set, locale);
  const authorHref = localePath(locale, `/authors/${slug}`);
  const cloths = clothSequence(set.volumes.map((v) => v.book.id));

  return (
    <div className="container page-content books-page">
      <JsonLd
        data={breadcrumbLd([
          { name: nav('authors'), path: localePath(locale, '/authors') },
          { name, path: authorHref },
          { name: title },
        ])}
      />
      <nav className="breadcrumb" aria-label={reading('breadcrumb')}>
        <Link prefetch={false} href={localePath(locale, '/authors')}>{nav('authors')}</Link>
        <span className="breadcrumb-sep" aria-hidden="true">›</span>
        <Link prefetch={false} href={authorHref}>{name}</Link>
        <span className="breadcrumb-sep" aria-hidden="true">›</span>
        <span className="breadcrumb-current" aria-current="page">{title}</span>
      </nav>

      <header className="page-header page-header--start">
        <h1>{title}</h1>
        <p className="books-count">
          <Link prefetch={false} href={authorHref}>{name}</Link>
          {' · '}
          {home(set.unit === 'volume' ? 'set_volume' : 'set_part', { count: set.count })}
        </p>
      </header>

      <ul className="shelf-grid books-grid">
        {set.volumes.map(({ book: c }, i) => (
          <li key={c.id}>
            <ShelfItem
              cloth={cloths[i]}
              sameAuthor
              book={{
                href: localePath(locale, `/collections/${c.slug}`),
                title: localized(c, 'title', locale) ?? c.titleAz,
                author: name,
                seed: c.id,
                originalLang: c.originalLang,
                kind: labels.genre(c.genre) ?? undefined,
                note: bookCount(home, c),
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
