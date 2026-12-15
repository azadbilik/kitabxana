import { SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';

/** What the site is and where things are, for AI tools (llmstxt.org) */
export function GET() {
  const page = (path: string, name: string, about: string) => `- [${name}](${SITE_URL}${path}): ${about}`;
  const body = `# Kitabxana.az

> Azərbaycan ədəbiyyatının onlayn kitabxanası. The online library of Azerbaijani literature: poems, stories, novels and plays by classical and modern authors, with translations, free to read.

The site is in Azerbaijani; the same pages in Russian and English start with /ru and /en. Each work has its own page with its full text, author, source and, where there are any, translations. Part of the Azad Bilik project (https://azadbilik.org).

## Library

${[
  page('/authors', 'Authors', 'every author, by kind and century, with biographies'),
  page('/works', 'Works', 'all works, by genre and form'),
  page('/collections', 'Books', 'books, divans and cycles with their contents'),
  page('/tags', 'Themes', 'poems and stories by theme and occasion'),
  page('/agac', 'Literature tree', 'the history of Azerbaijani literature by era, from the oral epics to today'),
].join('\n')}

## About

${[
  page('/about', 'About', 'what the library is and where its texts come from'),
  page('/contact', 'Contact', 'how to write to us'),
  page('/sitemap.xml', 'Sitemap', 'every page'),
].join('\n')}
`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
