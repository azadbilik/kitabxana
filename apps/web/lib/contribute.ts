import { localePath, splitLocale } from './i18n';

/** What a link to the contribute form can ask for: a tab, and for a translation the work it is of */
export interface ContributeTarget {
  kind: 'work' | 'translation' | 'author';
  work?: string;
}

const KINDS: readonly string[] = ['work', 'translation', 'author'];

/**
 * Link to the contribute form. The target follows a `#`, which a browser keeps to itself: every
 * work links here, and with the slug in the query string each link was a page of its own for the
 * server to render (crawlers asked for tens of thousands, 2026-12-26). Now they are one page,
 * held at the edge; the form reads the rest (`parseContributeHash`).
 */
export function contributePath(locale: string, { kind, work }: ContributeTarget): string {
  return `${localePath(locale, '/contribute')}#${kind}${work ? `=${encodeURIComponent(work)}` : ''}`;
}

/** `#translation=<slug>` → its tab and work; null for anything else */
export function parseContributeHash(hash: string): ContributeTarget | null {
  const [kind, slug] = hash.replace(/^#/, '').split('=');
  if (!KINDS.includes(kind)) return null;
  try {
    const work = kind === 'translation' && slug ? decodeURIComponent(slug) : undefined;
    return { kind: kind as ContributeTarget['kind'], ...(work && { work }) };
  } catch {
    return { kind: kind as ContributeTarget['kind'] }; // a broken escape in a hand-made link
  }
}

/** Where an old link (`/contribute?type=translation&work=<slug>`) leads now; null when it isn't one */
export function legacyContributeRedirect(pathname: string, query: URLSearchParams): string | null {
  const { locale, path } = splitLocale(pathname);
  if (path !== '/contribute' || (!query.has('type') && !query.has('work'))) return null;
  const work = query.get('work') || undefined;
  const type = query.get('type') ?? '';
  if (work) return contributePath(locale, { kind: 'translation', work });
  return KINDS.includes(type)
    ? contributePath(locale, { kind: type as ContributeTarget['kind'] })
    : localePath(locale, '/contribute');
}
