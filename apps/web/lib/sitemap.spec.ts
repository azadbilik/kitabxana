import { describe, expect, it, vi } from 'vitest';

const getSitemap = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ api: { getSitemap } }));
vi.mock('@/lib/seo', () => ({ SITE_URL: 'https://kitabxana.az' }));

import { indexXml, sectionEntries, urlsetXml } from './sitemap';

describe('urlsetXml', () => {
  it('lists one URL per locale with hreflang siblings, Azerbaijani unprefixed', () => {
    const xml = urlsetXml([{ path: '/works/foo' }]);
    expect(xml).toContain('<loc>https://kitabxana.az/works/foo</loc>');
    expect(xml).toContain('<loc>https://kitabxana.az/ru/works/foo</loc>');
    expect(xml).toContain('hreflang="x-default" href="https://kitabxana.az/works/foo"');
    expect(xml.match(/<url>/g)).toHaveLength(3);
  });
  it('lists only the locales a work has text in', () => {
    const xml = urlsetXml([{ path: '/works/foo', locales: ['az'] }]);
    expect(xml.match(/<url>/g)).toHaveLength(1);
    expect(xml).not.toContain('/ru/works/foo');
  });
  it('escapes XML', () => {
    expect(urlsetXml([{ path: '/tags/a&b' }])).toContain('a&amp;b');
  });
});

describe('sectionEntries', () => {
  it('lists a book only where the API says it has a title', async () => {
    getSitemap.mockResolvedValue({ collections: [{ slug: 'b', updatedAt: '2026-12-26', locales: ['az', 'ru'] }] });
    const xml = urlsetXml((await sectionEntries('collections'))!);
    expect(xml.match(/<url>/g)).toHaveLength(2);
    expect(xml).not.toContain('/en/collections/b');
  });
});

describe('indexXml', () => {
  it('points at each section', () => {
    expect(indexXml(['pages', 'works-1'])).toContain('<loc>https://kitabxana.az/sitemaps/works-1.xml</loc>');
  });
});
