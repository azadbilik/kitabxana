import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo';
import { api } from '@/lib/api';
import {
  BOUGH_ORDER, BRANCH_ORDER, BRANCHES, ERAS, FRUITS, GAPS, MISSING, boughName, boughOf, drawnYear, floruit, placeAuthor,
  type BoughKey, type TreeAuthor,
} from '@/lib/canon';
import { THREADS } from '@/lib/threads';
import { layoutTree } from '@/lib/tree-layout';
import { PageMessages } from '@/components/i18n/PageMessages';
import { LiteratureTree, type TreeEra, type TreeLeaf, type TreeThread } from '@/components/tree/LiteratureTree';
import '@/styles/tree.css';

export const revalidate = 600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'tree' });
  return pageMetadata({ locale, path: '/agac', title: t('title'), description: t('lead') });
}

const lang = (locale: string) => (locale === 'ru' || locale === 'en' ? locale : 'az');

function lifeYears(a: TreeAuthor, l: 'az' | 'ru' | 'en') {
  const b = a.bornYear ? `${a.bornYearApprox ? '~' : ''}${a.bornYear}` : '';
  // Both years rough: one tilde stands for the pair
  const d = a.diedYear ? `${a.diedYearApprox && !(a.bornYear && a.bornYearApprox) ? '~' : ''}${a.diedYear}` : '';
  if (b && d) return `${b}–${d}`;
  if (b) return `${{ az: 'd.', ru: 'род.', en: 'b.' }[l]} ${b}`;
  if (d) return `${{ az: 'ö.', ru: 'ум.', en: 'd.' }[l]} ${d}`;
  return '';
}

const ROMAN_N: Record<string, number> = { XII: 12, XIII: 13, XIV: 14, XV: 15, XVI: 16, XVII: 17, XVIII: 18, XIX: 19, XX: 20 };

/** A thread stop's date: its year, or roughly («XIV əsr», «~1920») where `when` says so */
function whenLabel(s: { year: number; when?: string }, l: 'az' | 'ru' | 'en') {
  if (!s.when) return String(s.year);
  const n = ROMAN_N[s.when];
  if (n) return l === 'az' ? `${s.when} əsr` : l === 'ru' ? `${s.when} в.` : `${n}th c.`;
  return `~${s.when}`;
}

/** First four-digit year in "1098–1159", "d. 1938", "XIV əsr" → sort key */
function sortYear(years: string | undefined): number {
  const y = years?.match(/\d{3,4}/);
  if (y) return Number(y[0]);
  const c = years?.match(/^([IVXL]+)/);
  return c ? ({ V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15, XVI: 16, XVII: 17, XVIII: 18, XIX: 19, XX: 20 }[c[1]] ?? 0) * 100 - 50 : 9999;
}

/**
 * The literature tree. The HTML is the same for everyone (edge-cached); a signed-in reader's
 * read marks colour the leaves in the browser.
 */
export default async function TreePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const l = lang(locale);
  const authors = await api.getAuthorTree();
  const stops = THREADS.flatMap((th) => th.stops);
  const brief = await api.getBrief(
    stops.flatMap((s) => (s.work ? [s.work] : [])),
    stops.flatMap((s) => (s.book ? [s.book] : [])),
  ).catch(() => ({ works: [], books: [] }));

  // Every leaf of the tree: the site's authors, then the names it lacks
  type Draft = Omit<TreeLeaf, 'x' | 'y' | 'rot' | 'size' | 'tone' | 'ring' | 'label'> & { key: string; year: number; sort: number; branch: string };
  const drafts: Draft[] = [];
  for (const a of authors) {
    const { era, branch } = placeAuthor(a);
    const year = floruit(a);
    drafts.push({
      key: a.slug, id: a.id, slug: a.slug, missing: false, fruit: a.slug in FRUITS,
      name: (l === 'ru' && a.nameRu) || (l === 'en' && a.nameEn) || a.nameAz,
      years: lifeYears(a, l), works: a.works, note: GAPS[a.slug],
      era, branch, ...boughOf(era, branch),
      year: drawnYear(era, branch, year, a.slug), sort: year ?? 9999,
    });
  }
  for (const m of MISSING) {
    const sort = sortYear(m.years) + 35;
    drafts.push({
      key: `m:${m.name}`, missing: true, fruit: false, name: m.name, years: m.years ?? '', works: 0, note: m.note,
      era: m.era, branch: m.branch, ...boughOf(m.era, m.branch),
      year: drawnYear(m.era, m.branch, sort > 9000 ? null : sort, m.name), sort,
    });
  }

  const drawing = layoutTree(
    drafts.map((d) => ({ key: d.key, bough: d.bough, year: d.year, works: d.works, fruit: d.fruit, label: d.slug ? FRUITS[d.slug]?.[l] : undefined })),
    BOUGH_ORDER,
  );
  const leaves: TreeLeaf[] = drafts.map(({ key, year, sort, branch, ...d }, i) => {
    const { label, ...at } = drawing.leaves[i];
    return { ...d, ...at, label: label && { ...label, text: FRUITS[d.slug!][l] } };
  });

  // The same leaves as a list, era by era
  const eras: TreeEra[] = ERAS.flatMap((e) => {
    const mine = drafts.map((d, i) => ({ d, i })).filter((x) => x.d.era === e.key);
    if (!mine.length) return [];
    return [{
      key: e.key, when: e.when, title: e.title[l], gist: e.gist[l],
      ring: e.until != null || e.key === 'independence' ? ERAS.filter((x) => x.until != null || x.key === 'independence').indexOf(e) : undefined,
      authors: mine.filter((x) => !x.d.missing).length,
      missing: mine.filter((x) => x.d.missing).length,
      branches: BRANCH_ORDER.flatMap((k) => {
        const of = mine.filter((x) => x.d.branch === k).sort((x, y) => x.d.sort - y.d.sort || x.d.name.localeCompare(y.d.name, 'az'));
        return of.length ? [{ key: k, name: BRANCHES[k][l], leaves: of.map((x) => x.i) }] : [];
      }),
    }];
  });

  // The two lines that run beside the eras come after them
  eras.sort((a, b) => Number(a.ring == null) - Number(b.ring == null));

  // A thread keeps the stops the site publishes, and is shown with three or more
  const works = new Map(brief.works.map((w) => [w.slug, w]));
  const books = new Map(brief.books.map((b) => [b.slug, b]));
  const threads: TreeThread[] = THREADS.map((th) => ({
    key: th.key,
    title: th.title[l],
    gist: th.gist[l],
    stops: th.stops.flatMap((s) => {
      const item = s.work ? works.get(s.work) : s.book ? books.get(s.book) : undefined;
      if (!item) return [];
      const a = item.author;
      return [{
        id: item.id,
        kind: s.work ? ('work' as const) : ('book' as const),
        href: s.work ? `/works/${item.slug}` : `/collections/${item.slug}`,
        title: (l === 'ru' && item.titleRu) || (l === 'en' && item.titleEn) || item.titleAz,
        author: a ? (l === 'ru' && a.nameRu) || (l === 'en' && a.nameEn) || a.nameAz : '',
        authorSlug: a?.slug ?? '',
        when: whenLabel(s, l),
        note: s.note?.[l],
      }];
    }),
  })).filter((th) => th.stops.length >= 3);

  const { leaves: _, boughs, ...wood } = drawing;
  return (
    <div className="container page-content tree-page">
      <PageMessages of="tree">
        <LiteratureTree
          wood={wood}
          boughs={boughs.filter((b) => b.n >= 10).map((b) => ({ ...b, name: boughName(b.key as BoughKey)[l] }))}
          kinds={Object.fromEntries([...BRANCH_ORDER, 'emigration' as const, 'south' as const].map((k) => [k, boughName(k)[l]]))}
          leaves={leaves}
          eras={eras}
          threads={threads}
        />
      </PageMessages>
    </div>
  );
}
