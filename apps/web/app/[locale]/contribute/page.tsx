import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { api } from '@/lib/api';
import { loadPage } from '@/lib/content';
import { localized } from '@/lib/locale';
import { pageMetadata } from '@/lib/seo';
import { PageMessages } from '@/components/i18n/PageMessages';
import { ContributeForm, type AuthorOption } from '@/components/contribute/ContributeForm';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'contribute' });

  return pageMetadata({ locale, path: '/contribute', title: t('title'), description: t('intro') });
}

export default async function ContributePage({ params }: Props) {
  const { locale } = await params;
  // The tab and work a link asks for follow a # (lib/contribute.ts) and are read by the form:
  // the page is the same for every link, so the edge keeps one copy
  const [t, guide, authorsRes] = await Promise.all([
    getTranslations({ locale, namespace: 'contribute' }),
    loadPage('contribute-guide', locale),
    api.getAuthors(new URLSearchParams({ limit: '100' })) as Promise<{ data: any[] }>,
  ]);

  const authors: AuthorOption[] = authorsRes.data
    .map((a) => ({ id: a.id, slug: a.slug, name: localized(a, 'name', locale) ?? a.nameAz }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));

  return (
    <div className="container page-content">
      <header className="page-header page-header--top">
        <h1>{t('title')}</h1>
      </header>
      <div className="ornament" aria-hidden="true" />
      <div className="contribute-column">
        <p className="contribute-intro">{t('intro')}</p>
        <details className="contribute-guide">
          <summary>{guide.title}</summary>
          <div className="page-prose" dangerouslySetInnerHTML={{ __html: guide.html }} />
        </details>
        <PageMessages of="contribute">
          <ContributeForm authors={authors} />
        </PageMessages>
      </div>
    </div>
  );
}
