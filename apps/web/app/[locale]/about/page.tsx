import type { Metadata } from 'next';
import { EndMark } from '@/components/layout/EndMark';
import { loadPage } from '@/lib/content';
import { pageMetadata } from '@/lib/seo';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const page = await loadPage('about', locale);
  return pageMetadata({ locale, path: '/about', title: page.title, description: page.description });
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  const page = await loadPage('about', locale);

  return (
    <div className="container page-content">
      <header className="page-header">
        <h1>{page.title}</h1>
      </header>
      <div className="ornament" />
      <article className="page-prose" dangerouslySetInnerHTML={{ __html: page.html }} />
      <div className="page-end">
        <EndMark />
        <p lang="az">
          Açıldı hər kitab, hər köhnə dəftər,<br />
          Lal qalan vərəqlər dilləndi yeksər,<br />
          Eldən-elə gəzdi sözlər, nəğmələr,<br />
          Köçəri karvantək keçdi əsrlər,<br />
          Söz qaldı yazandan nişanə, əsər.
        </p>
      </div>
    </div>
  );
}
